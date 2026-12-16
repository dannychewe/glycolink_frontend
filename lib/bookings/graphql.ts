import { gql } from "@apollo/client";

export const AVAILABLE_SLOTS_QUERY = gql`
  query PatientAvailableSlots($providerId: UUID!, $date: Date!) {
    availableSlots(providerId: $providerId, date: $date) {
      startTime
      endTime
    }
  }
`;

export const UPCOMING_APPOINTMENT_QUERY = gql`
  query PatientUpcomingAppointment {
    upcomingAppointment {
      appointment {
        id
        patientId
        providerId
        organizationId
        status
        startsAt
        endsAt
        consultationType
        source
        cancelReason
        cancelledAt
        completedAt
        rescheduledFromAppointmentId
      }
      provider {
        id
        displayName
        specialties
        consultationFee
        shortBio
      }
    }
  }
`;

export const APPOINTMENT_QUERY = gql`
  query PatientAppointment($id: UUID!) {
    appointment(id: $id) {
      id
      patientId
      providerId
      organizationId
      consultationType
      source
      startsAt
      endsAt
      status
      cancelReason
      cancelledAt
      completedAt
      rescheduledFromAppointmentId
    }
  }
`;

export const MY_APPOINTMENTS_QUERY = gql`
  query PatientAppointments($limit: Int, $status: String) {
    myAppointments(limit: $limit, status: $status) {
      id
      patientId
      providerId
      organizationId
      consultationType
      source
      startsAt
      endsAt
      status
      cancelReason
      cancelledAt
      completedAt
      rescheduledFromAppointmentId
    }
  }
`;

export const CONSULTANT_APPOINTMENTS_PAGE_QUERY = gql`
  query ConsultantAppointmentsPage($view: String!, $search: String, $page: Int, $limit: Int) {
    consultantAppointmentsPage(view: $view, search: $search, page: $page, limit: $limit) {
      items {
        id
        patientId
        patientName
        providerId
        providerName
        organizationId
        consultationType
        source
        startsAt
        endsAt
        status
        cancelReason
        cancelledAt
        completedAt
        rescheduledFromAppointmentId
      }
      total
      page
      limit
    }
  }
`;

export const CONSULTANT_APPOINTMENT_DETAIL_QUERY = gql`
  query ConsultantAppointmentDetail($id: UUID!) {
    appointment(id: $id) {
      id
      patientId
      patientName
      providerId
      providerName
      organizationId
      consultationType
      source
      startsAt
      endsAt
      status
      cancelReason
      cancelledAt
      completedAt
      rescheduledFromAppointmentId
      followUpStatus
      followUpRequestedAt
      followUpDecidedAt
      followUpMessage
      followUpResponseMessage
    }
  }
`;

export const PENDING_ACTIONS_QUERY = gql`
  query PatientPendingActions($appointmentId: UUID) {
    pendingActions(appointmentId: $appointmentId) {
      action
      title
      description
      status
      dueAt
      appointment {
        id
        patientId
        providerId
        organizationId
        startsAt
        endsAt
        status
        consultationType
        source
      }
      provider {
        id
        displayName
        specialties
        consultationFee
        shortBio
      }
    }
  }
`;

export const CREATE_APPOINTMENT_MUTATION = gql`
  mutation PatientCreateAppointment(
    $providerId: UUID!
    $startTime: DateTime!
    $endTime: DateTime!
    $consultationType: String
  ) {
    createAppointment(
      providerId: $providerId
      startTime: $startTime
      endTime: $endTime
      consultationType: $consultationType
    ) {
      appointment {
        id
        status
        startsAt
        endsAt
        consultationType
        providerId
        patientId
        organizationId
        source
        cancelReason
        cancelledAt
        completedAt
        rescheduledFromAppointmentId
      }
    }
  }
`;

export const BOOK_APPOINTMENT_MUTATION = gql`
  mutation PatientBookAppointment(
    $providerId: UUID!
    $startTime: DateTime!
    $endTime: DateTime!
    $consultationType: String
  ) {
    bookAppointment(
      providerId: $providerId
      startTime: $startTime
      endTime: $endTime
      consultationType: $consultationType
    ) {
      appointment {
        id
        status
        startsAt
        endsAt
        consultationType
        providerId
        patientId
        organizationId
        source
        cancelReason
        cancelledAt
        completedAt
        rescheduledFromAppointmentId
      }
    }
  }
`;

export const RESCHEDULE_APPOINTMENT_MUTATION = gql`
  mutation PatientRescheduleAppointment(
    $appointmentId: UUID!
    $newStartTime: DateTime!
    $newEndTime: DateTime!
  ) {
    rescheduleAppointment(
      appointmentId: $appointmentId
      newStartTime: $newStartTime
      newEndTime: $newEndTime
    ) {
      appointment {
        id
        status
        startsAt
        endsAt
        rescheduledFromAppointmentId
      }
    }
  }
`;

export const CANCEL_APPOINTMENT_MUTATION = gql`
  mutation PatientCancelAppointment($appointmentId: UUID!, $reason: String) {
    cancelAppointment(appointmentId: $appointmentId, reason: $reason) {
      appointment {
        id
        status
        cancelledAt
        cancelReason
      }
    }
  }
`;

export const RESPOND_APPOINTMENT_FOLLOW_UP_MUTATION = gql`
  mutation RespondToAppointmentFollowUp($appointmentId: UUID!, $accept: Boolean!, $responseMessage: String) {
    respondToAppointmentFollowUp(appointmentId: $appointmentId, accept: $accept, responseMessage: $responseMessage) {
      appointment {
        id
        followUpStatus
        followUpRequestedAt
        followUpDecidedAt
        followUpResponseMessage
      }
    }
  }
`;

export const TODAYS_APPOINTMENTS_QUERY = gql`
  query TodaysAppointments($date: Date) {
    todaysAppointments(date: $date) {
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

export const UPCOMING_APPOINTMENTS_QUERY = gql`
  query UpcomingAppointments($limit: Int) {
    upcomingAppointments(limit: $limit) {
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
