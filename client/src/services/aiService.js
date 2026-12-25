import { apiClient } from './apiClient';

export async function classifyReturnWithAiRequest(returnId) {
  const response = await apiClient.post('/decision/classify', { returnId });
  return response.data.data;
}

export async function reviewAiAssessmentRequest(assessmentId, { acceptedBySeller, reviewNote = '' }) {
  const response = await apiClient.patch(`/decision/assessments/${assessmentId}/review`, {
    acceptedBySeller,
    reviewNote,
  });
  return response.data.data.assessment;
}
