const transactionService = require('../services/transactionService');

// GET /api/transactions/mine - the caller's own transactions.
// Both id and role come from the token, never from the request.
const getMyTransactions = async (req, res, next) => {
  try {
    const result = await transactionService.getMyTransactions({
      userId: req.user.id,
      role: req.user.role,
    });
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMyTransactions };
