import { gql } from "@apollo/client";

export const CONSULTANT_DASHBOARD_QUERY = gql`
  query ConsultantDashboard {
    consultantDashboardOverview {
      careProgrammesCount
      activePatientsCount
      todayConsultationsCount
      upcomingConsultationsCount
      openClinicalAlertsCount
      monitoringFollowUpsCount
      baselinesToReviewCount
      patientsRequiringAttentionCount
      asOf
    }
    myCareProgrammes {
      id
      name
      status
    }
    todaysAppointments(limit: 5, excludeInactive: true) {
      patientName
      appointment {
        id
        startsAt
        endsAt
        status
        consultationType
        patientId
      }
    }
  }
`;
