const incomeService = require('../services/incomeService');

// GET /api/income/summary - the freelancer's own income. Id comes from the token only.
const getIncomeSummary = async (req, res, next) => {
  try {
    const result = await incomeService.getIncomeSummary(req.user.id);
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

module.exports = { getIncomeSummary };
