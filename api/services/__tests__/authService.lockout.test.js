/**
 * Unit tests for account lockout (Part 3 security feature 1).
 * The database, bcrypt, JWT and logger are replaced with small in-memory
 * fakes, so these tests run in the pipeline without MongoDB.
 */

process.env.LOCKOUT_MAX_ATTEMPTS = '5';
process.env.LOCKOUT_DURATION_MS = '900000'; // 15 minutes

// ---- fakes (jest.mock factories may only use variables named mock*) ----
const mockUsers = {};

function mockDoc(record) {
    if (!record) return null;
    return { ...record, toJSON: () => ({ id: record.id, email: record.email }) };
}

jest.mock('../../models/User', () => ({
    findOne: jest.fn(({ email }) => ({
        select: () => Promise.resolve(mockDoc(Object.values(mockUsers).find((u) => u.email === email))),
    })),
    findOneAndUpdate: jest.fn(({ _id }, update) => ({
        select: () => {
            const user = mockUsers[_id];
            if (!user) return Promise.resolve(null);
            for (const [key, by] of Object.entries(update.$inc || {})) user[key] = (user[key] || 0) + by;
            return Promise.resolve(mockDoc(user));
        },
    })),
    updateOne: jest.fn(async ({ _id }, update) => {
        const user = mockUsers[_id];
        if (user) Object.assign(user, update.$set || {});
    }),
}));

jest.mock('../../utils/hashpassword', () => ({
    hashPassword: async (plain) => `hash:${plain}`,
    comparePassword: async (plain, hash) => hash === `hash:${plain}`,
}));

jest.mock('../../utils/generateToken', () => () => 'test-token');

jest.mock('../../utils/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() }));

// virtual: the audit service only exists once feature 2 is merged
jest.mock('../auditService', () => ({ record: jest.fn(async () => {}) }), { virtual: true });

const logger = require('../../utils/logger');
const authService = require('../authService');

const EMAIL = 'lock@example.com';
const RIGHT = 'Password123';
const WRONG = 'WrongPassword999';
let now;

function login(password, email = EMAIL) {
    return authService.loginUser({ email, password }, { ip: '127.0.0.1' });
}

// every failure must look identical to the client
async function expectGenericFailure(password, expectedReason, email) {
    const err = await login(password, email).then(
        () => { throw new Error('login should have failed'); },
        (e) => e
    );
    expect(err.status).toBe(401);
    expect(err.message).toBe('Invalid email or password');
    expect(err.logReason).toBe(expectedReason);
}

async function failTimes(n) {
    for (let i = 0; i < n; i += 1) await expectGenericFailure(WRONG, 'invalid_credentials');
}

beforeEach(() => {
    for (const key of Object.keys(mockUsers)) delete mockUsers[key];
    mockUsers.u1 = {
        _id: 'u1', id: 'u1', email: EMAIL, passwordHash: `hash:${RIGHT}`, failedLoginAttempts: 0, lockUntil: null,
    };
    now = Date.parse('2026-11-07T10:00:00Z');
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    jest.clearAllMocks();
});

afterEach(() => jest.restoreAllMocks());

describe('account lockout', () => {
    test('uses 5 attempts and 15 minutes from the environment', () => {
        expect(authService.LOCKOUT_MAX_ATTEMPTS).toBe(5);
        expect(authService.LOCKOUT_DURATION_MS).toBe(900000);
    });

    test('counts wrong passwords but does not lock before the limit', async () => {
        await failTimes(4);
        expect(mockUsers.u1.failedLoginAttempts).toBe(4);
        expect(mockUsers.u1.lockUntil).toBeNull();
        await expect(login(RIGHT)).resolves.toHaveProperty('token', 'test-token');
    });

    test('a successful login resets the counter', async () => {
        await failTimes(4);
        await login(RIGHT);
        expect(mockUsers.u1.failedLoginAttempts).toBe(0);
        await failTimes(4);
        expect(mockUsers.u1.lockUntil).toBeNull();
    });

    test('the 5th wrong password locks the account for 15 minutes and logs it', async () => {
        await failTimes(5);
        expect(mockUsers.u1.lockUntil.getTime()).toBe(now + 900000);
        expect(mockUsers.u1.failedLoginAttempts).toBe(0);
        expect(logger.warn).toHaveBeenCalledWith(
            'Account locked after repeated failed logins',
            expect.objectContaining({ event: 'auth.account_locked', userId: 'u1' })
        );
    });

    test('the correct password is refused while locked, with the same generic 401', async () => {
        await failTimes(5);
        await expectGenericFailure(RIGHT, 'account_locked');
    });

    test('more guesses while locked do not extend the lock', async () => {
        await failTimes(5);
        const lockedUntil = mockUsers.u1.lockUntil.getTime();
        now += 60000;
        await expectGenericFailure(WRONG, 'account_locked');
        expect(mockUsers.u1.lockUntil.getTime()).toBe(lockedUntil);
        expect(mockUsers.u1.failedLoginAttempts).toBe(0);
    });

    test('after the lock expires the user can log in and the lock is cleared', async () => {
        await failTimes(5);
        now += 900001;
        await expect(login(RIGHT)).resolves.toHaveProperty('token', 'test-token');
        expect(mockUsers.u1.lockUntil).toBeNull();
    });

    test('an unknown email gets the identical response and never locks anything', async () => {
        for (let i = 0; i < 6; i += 1) {
            await expectGenericFailure(WRONG, 'invalid_credentials', 'nobody@example.com');
        }
        expect(mockUsers.u1.failedLoginAttempts).toBe(0);
    });
});