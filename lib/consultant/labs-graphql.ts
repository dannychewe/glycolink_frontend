import { gql } from "@apollo/client";

export const PENDING_LAB_REVIEWS_QUERY = gql`
  query ConsultantPendingLabReviews($limit: Int) {
    pendingLabReviews(limit: $limit) {
      patientName
      labOrder {
        id
        status
        orderedAt
        encounterId
        patientId
      }
      results {
        testId
        testName
        result {
          id
          valueText
          valueNumeric
          unit
          referenceRange
          flag
          attachments { id originalName fileUrl }
          resultedAt
          criticalFlags {
            id
            severity
            notifiedProviderAt
            acknowledgedAt
          }
        }
      }
    }
  }
`;

export const PENDING_LAB_REVIEWS_PAGE_QUERY = gql`
  query ConsultantPendingLabReviewsPage($page: Int, $limit: Int, $search: String) {
    pendingLabReviewsPage(page: $page, limit: $limit, search: $search) {
      items {
        patientName
        labOrder {
          id
          status
          orderedAt
          encounterId
          patientId
          tests { id testName priority }
        }
        results { testId testName result { flag criticalFlags { id severity acknowledgedAt } } }
      }
      total
      page
      limit
    }
  }
`;

export const LAB_ORDER_DETAIL_QUERY = gql`
  query ConsultantLabOrderDetail($labOrderId: UUID!) {
    labOrderDetail(labOrderId: $labOrderId) {
      id
      status
      orderedAt
      patientId
      patientName
      encounterId
      tests {
        id
        testName
        priority
        results {
          id
          valueText
          valueNumeric
          unit
          referenceRange
          flag
          resultedAt
          attachments { id originalName fileUrl }
          criticalFlags { id severity notifiedProviderAt acknowledgedAt acknowledgedByUserId }
        }
      }
      reviewNotes { id note createdAt providerId }
    }
  }
`;

export const LAB_ORDERS_BY_ENCOUNTER_QUERY = gql`
  query ConsultantLabOrdersByEncounter($encounterId: UUID!) {
    labOrdersByEncounter(encounterId: $encounterId) {
      id
      status
      orderedAt
      patientId
      tests {
        id
        testName
        priority
        results {
          id
          valueText
          valueNumeric
          unit
          referenceRange
          flag
          resultedAt
          attachments { id originalName fileUrl }
        }
      }
    }
  }
`;

export const CREATE_LAB_ORDER_MUTATION = gql`
  mutation ConsultantCreateLabOrder($encounterId: UUID!, $tests: [LabOrderTestInput!]!) {
    createLabOrder(encounterId: $encounterId, tests: $tests) {
      labOrder {
        id
        status
        orderedAt
        tests {
          id
          testName
          priority
        }
      }
    }
  }
`;

export const RECORD_CONSULTANT_LAB_RESULT_MUTATION = gql`
  mutation ConsultantRecordLabResult($testId: UUID!, $data: LabResultInput!, $file: Upload) {
    recordConsultantLabResult(testId: $testId, data: $data, file: $file) {
      result {
        id
        valueText
        valueNumeric
        unit
        referenceRange
        flag
        resultedAt
        attachments { id originalName fileUrl }
      }
    }
  }
`;

export const REVIEW_LAB_RESULTS_MUTATION = gql`
  mutation ConsultantReviewLabResults($labOrderId: UUID!, $notes: String!) {
    reviewLabResults(labOrderId: $labOrderId, notes: $notes) {
      reviewNote {
        id
        note
        createdAt
        providerId
      }
    }
  }
`;

export const CLOSE_LAB_ORDER_MUTATION = gql`
  mutation ConsultantCloseLabOrder($labOrderId: UUID!) {
    closeLabOrder(labOrderId: $labOrderId) {
      labOrder {
        id
        status
      }
    }
  }
`;

export const ACKNOWLEDGE_CRITICAL_RESULT_FLAG_MUTATION = gql`
  mutation ConsultantAcknowledgeCriticalResultFlag($flagId: UUID!) {
    acknowledgeCriticalResultFlag(flagId: $flagId) {
      flag {
        id
        severity
        notifiedProviderAt
        acknowledgedAt
        acknowledgedByUserId
      }
    }
  }
`;

export const LAB_TEST_SUGGESTIONS = [
  "HbA1c",
  "Fasting Blood Glucose",
  "Random Blood Glucose",
  "Urine Albumin-Creatinine Ratio (UACR)",
  "Creatinine & eGFR",
  "Lipid Panel",
  "Liver Function Tests",
  "Complete Blood Count (CBC)",
  "Thyroid Function (TSH)",
  "Urine Dipstick",
  "Urea & Electrolytes",
  "Vitamin B12",
] as const;

export const LAB_PRIORITY_OPTIONS = [
  { value: "ROUTINE", label: "Routine" },
  { value: "URGENT", label: "Urgent" },
  { value: "STAT", label: "STAT" },
] as const;
