const { hashPassword, comparePassword } = require('../utils/hashpassword');
const generateToken = require('../utils/generateToken');
const User = require('../models/User');

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
    try {
        const { fullName, email, password } = req.body;

        const existingUser = User.findByEmail(email);
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email address already exists',
            });
        }

        const hashedPassword = await hashPassword(password);

        // placeholder till part 2
        const user = User.createUser({ fullName, email, hashedPassword, role: 'client' });

        const token = generateToken(user);

        return res.status(201).json({
            success: true,
            message: 'Account created successfully',
            token,
            user: User.toSafeUser(user),
        });
    } catch (err) {
        next(err);
    }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
    try {
        const { email, password } = req.body;
        const user = User.findByEmail(email);


        const invalidCredentials = () =>
            res.status(401).json({ success: false, message: 'Invalid email or password' });

        if (!user) return invalidCredentials();

        const passwordMatches = await comparePassword(password, user.password);
        if (!passwordMatches) return invalidCredentials();

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user: User.toSafeUser(user),
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { register, login };