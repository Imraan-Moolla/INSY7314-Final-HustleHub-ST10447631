const authService = require('../services/authService');

// controller stays thin — just handles req/res, all the actual logic is in authService


// handles POST /api/auth/register — passes the body to authService and returns the new user + token
async function register(req, res, next) {
    try {
        const { token, user } = await authService.registerUser(req.body);

        return res.status(201).json({
            success: true,
            message: 'Account created successfully',
            token,
            user,
        });
    } catch (err) {
        next(err);
    }
}



// Login controller: handles POST /api/auth/login 
// — passes the body to authService and returns the token + user on success

async function login(req, res, next) {
    try {
        const { token, user } = await authService.loginUser(req.body);

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user,
        });
    } catch (err) {
        next(err);
    }
}

// requireAuth already checked the token and set req.user before this runs
// handles GET /api/auth/me — returns the profile for the authenticated user

async function me(req, res, next) {
    try {
        const { user } = await authService.getUserProfile(req.user.id);

        return res.status(200).json({
            success: true,
            user,
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { register, login, me };