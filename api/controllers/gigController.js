const gigService = require('../services/gigService');

// gig controller: thin. Read req, call the service, shape the response.

async function listGigs(req, res, next) {
    try {
        const result = await gigService.listGigs(req.pagination);
        return res.status(200).json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
}

async function getMyGigs(req, res, next) {
    try {
        const result = await gigService.getMyGigs(req.user.id);
        return res.status(200).json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
}

async function getGig(req, res, next) {
    try {
        const result = await gigService.getGig(req.params.id, req.user.id);
        return res.status(200).json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
}

async function createGig(req, res, next) {
    try {
        const result = await gigService.createGig(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: 'Gig created successfully',
            ...result,
        });
    } catch (err) {
        next(err);
    }
}

async function updateGig(req, res, next) {
    try {
        const result = await gigService.updateGig(req.params.id, req.user.id, req.body);
        return res.status(200).json({
            success: true,
            message: 'Gig updated successfully',
            ...result,
        });
    } catch (err) {
        next(err);
    }
}

async function deleteGig(req, res, next) {
    try {
        await gigService.deleteGig(req.params.id, req.user.id);
        return res.status(200).json({ success: true, message: 'Gig deleted successfully' });
    } catch (err) {
        next(err);
    }
}

module.exports = { listGigs, getMyGigs, getGig, createGig, updateGig, deleteGig };
