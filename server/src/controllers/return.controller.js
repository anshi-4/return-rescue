import {
  assessAndInspectReturn,
  cancelReturnRequest,
  createReturnRequest,
  getReturnDetails,
  getReturnTimeline,
  listBuyerReturns,
  listSellerReturns,
  recordInterventionOutcome,
  recordSellerDecision,
  respondToIntervention,
  updateReturnStatus,
} from '../services/return.service.js';
import { sendSuccess } from '../utils/response.js';

export async function handleCreateReturn(req, res, next) {
  try {
    const result = await createReturnRequest(req.user._id, req.validatedBody);
    return sendSuccess(
      res,
      {
        return: result.returnDoc,
        decision: result.returnDoc.decision,
        eligibility: result.returnDoc.eligibility,
        interventions: result.interventions,
        initialEvent: result.initialEvent,
      },
      201
    );
  } catch (err) {
    return next(err);
  }
}

export async function handleListMyReturns(req, res, next) {
  try {
    const data = await listBuyerReturns(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleListSellerReturns(req, res, next) {
  try {
    const data = await listSellerReturns(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleGetReturn(req, res, next) {
  try {
    const data = await getReturnDetails(req.params.id, req.user);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleGetReturnTimeline(req, res, next) {
  try {
    const events = await getReturnTimeline(req.params.id, req.user);
    return sendSuccess(res, { events }, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleCancelReturn(req, res, next) {
  try {
    const updated = await cancelReturnRequest(
      req.params.id,
      req.user._id,
      req.validatedBody.note
    );
    return sendSuccess(res, { return: updated }, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleRespondIntervention(req, res, next) {
  try {
    const data = await respondToIntervention(
      req.params.id,
      req.params.interventionId,
      req.user._id,
      req.validatedBody
    );
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleInterventionOutcome(req, res, next) {
  try {
    const data = await recordInterventionOutcome(
      req.params.id,
      req.params.interventionId,
      req.user._id,
      req.validatedBody
    );
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleAssessReturn(req, res, next) {
  try {
    const data = await assessAndInspectReturn(
      req.params.id,
      req.user._id,
      req.validatedBody
    );
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleSellerDecision(req, res, next) {
  try {
    const data = await recordSellerDecision(
      req.params.id,
      req.user._id,
      req.validatedBody
    );
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleUpdateReturnStatus(req, res, next) {
  try {
    const updated = await updateReturnStatus(
      req.params.id,
      req.user._id,
      req.validatedBody
    );
    return sendSuccess(res, { return: updated }, 200);
  } catch (err) {
    return next(err);
  }
}
