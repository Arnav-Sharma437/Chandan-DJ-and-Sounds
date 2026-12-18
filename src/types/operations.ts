export type DbLeaveType = "Paid" | "Casual" | "Sick" | "Emergency";
export type DbLeaveStatus = "Pending" | "Approved" | "Rejected";

export interface DbLeaveRequest {
  id: string;
  employee_id: string;
  leave_type: DbLeaveType;
  from_date: string;
  to_date: string;
  days_count: number;
  is_paid_leave: boolean;
  notified_owner_by_phone: boolean;
  is_event_day_conflict: boolean;
  is_peak_season: boolean;
  reason: string;
  status: DbLeaveStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_remarks: string | null;
  created_at: string;
  updated_at: string;
  employee: {
    id: string;
    profile_id: string | null;
    employee_code: string;
    full_name: string;
  } | null;
}

export interface DbMonthlyLeaveBalance {
  id: string;
  employee_id: string;
  leave_month: string;
  allocated_paid_leaves: number;
  used_paid_leaves: number;
  expired_leaves: number;
  updated_at: string;
  employee: {
    id: string;
    employee_code: string;
    full_name: string;
  } | null;
}

export type DbRuleCategory =
  | "Attendance"
  | "Leave"
  | "Uniform & Conduct"
  | "Equipment Care"
  | "Payments"
  | "General";

export interface DbRulePolicy {
  id: string;
  rule_key: string;
  category: DbRuleCategory;
  title_en: string;
  title_hi: string;
  content_en: string;
  content_hi: string;
  version: number;
  is_active: boolean;
  published_by: string;
  created_at: string;
  updated_at: string;
}

export interface DbRuleAcceptance {
  id: string;
  employee_id: string;
  rule_version: number;
  digital_signature: string;
  accepted_at: string;
  employee: {
    id: string;
    employee_code: string;
    full_name: string;
  } | null;
}

export interface DbPetrolAllowance {
  id: string;
  employee_id: string;
  allowance_date: string;
  brought_bike: boolean;
  is_qualifying_day: boolean;
  amount: number;
  notes: string | null;
  managed_by: string;
  created_at: string;
  updated_at: string;
  employee: {
    id: string;
    employee_code: string;
    full_name: string;
  } | null;
}

export type DbFineStatus = "Pending" | "Deducted" | "Waived";

export interface DbUniformFine {
  id: string;
  employee_id: string;
  fine_date: string;
  amount: number;
  reason: string;
  status: DbFineStatus;
  salary_payment_id: string | null;
  recorded_by: string;
  created_at: string;
  updated_at: string;
  employee: {
    id: string;
    employee_code: string;
    full_name: string;
  } | null;
}

export type DbTaskCategory =
  | "Speaker Maintenance"
  | "Cable & Truss Check"
  | "Vehicle Service"
  | "Warehouse";
export type DbTaskPriority = "High" | "Medium" | "Low";
export type DbTaskStatus = "Pending" | "In Progress" | "Completed";

export interface DbOffSeasonTask {
  id: string;
  title: string;
  category: DbTaskCategory;
  assigned_employee_id: string | null;
  due_date: string;
  priority: DbTaskPriority;
  status: DbTaskStatus;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  employee: {
    id: string;
    profile_id: string | null;
    employee_code: string;
    full_name: string;
  } | null;
}

export type DbNotificationType =
  | "booking_assignment"
  | "booking_update"
  | "leave_decision"
  | "salary_payment"
  | "advance_decision"
  | "rules_update"
  | "task_assignment"
  | "expense_decision";

export interface DbNotification {
  id: string;
  recipient_profile_id: string | null;
  title: string;
  message: string;
  type: DbNotificationType;
  is_read: boolean;
  related_entity_type: string | null;
  related_entity_id: string | null;
  created_at: string;
}

export interface DbAppSettings {
  singleton_key: boolean;
  company_name: string;
  petrol_allowance_per_day: number;
  uniform_fine_amount: number;
  monthly_paid_leaves: number;
  leave_carry_forward: boolean;
  salary_window_start_day: number;
  salary_window_end_day: number;
  current_rules_version: number;
  peak_season_active: boolean;
  updated_at: string;
}

export interface SimpleEmployeeOption {
  id: string;
  profile_id: string | null;
  employee_code: string;
  full_name: string;
  status: "Active" | "Inactive";
}

export const DEFAULT_BILINGUAL_RULES: Array<{
  rule_key: string;
  category: DbRuleCategory;
  title_en: string;
  title_hi: string;
  content_en: string;
  content_hi: string;
}> = [
  {
    rule_key: "rule-daily-attendance",
    category: "Attendance",
    title_en: "1. Daily Attendance Mandatory",
    title_hi: "1. दैनिक उपस्थिति अनिवार्य है",
    content_en: "Daily attendance is mandatory for all active staff members.",
    content_hi: "सभी सक्रिय कर्मचारियों के लिए प्रतिदिन उपस्थिति दर्ज करना अनिवार्य है।",
  },
  {
    rule_key: "rule-day-night-duty",
    category: "Attendance",
    title_en: "2. Separate Day & Night Duty",
    title_hi: "2. दिन और रात की ड्यूटी अलग-अलग दर्ज होगी",
    content_en: "Day Duty and Night Duty must be recorded separately.",
    content_hi: "डे ड्यूटी और नाइट ड्यूटी को अलग-अलग रिकॉर्ड किया जाना अनिवार्य है।",
  },
  {
    rule_key: "rule-leave-policy",
    category: "Leave",
    title_en: "3. Leave Policy & Restrictions",
    title_hi: "3. अवकाश नियम एवं शर्तें",
    content_en:
      "Max 3 paid leaves/month (no carry-forward, expires month-end). Event days during season are not eligible. Emergency leave requires prior phone notice directly to the owner; unannounced season leave may incur 2 days' salary deduction.",
    content_hi:
      "प्रति माह अधिकतम 3 सवैतनिक अवकाश (कोई कैरी-फॉरवर्ड नहीं)। सीजन के दौरान इवेंट के दिन छुट्टी मान्य नहीं है। आपातकालीन छुट्टी के लिए मालिक को फोन पर पूर्व सूचना देना अनिवार्य है; बिना सूचना सीजन में छुट्टी पर 2 दिन का वेतन कट सकता है।",
  },
  {
    rule_key: "rule-salary-advance-app",
    category: "Payments",
    title_en: "4. App-Based Salary & Advance Ledger",
    title_hi: "4. वेतन और एडवांस का ऐप में रिकॉर्ड",
    content_en:
      "All salary and advance records will be maintained transparently in the application. Salary payout window is 1st to 5th of each month.",
    content_hi:
      "सभी वेतन और एडवांस का हिसाब एप्लिकेशन में रखा जाएगा। वेतन भुगतान माह की 1 से 5 तारीख के बीच किया जाएगा।",
  },
  {
    rule_key: "rule-daily-wages",
    category: "Payments",
    title_en: "5. Daily Wage Rates",
    title_hi: "5. दैनिक मजदूरी दरें",
    content_en: "Daily wages: ₹500 for Day Duty and ₹1,000 for Night Duty.",
    content_hi: "दैनिक मजदूरी: डे ड्यूटी ₹500 और नाइट ड्यूटी ₹1,000 तय है।",
  },
  {
    rule_key: "rule-petrol-allowance",
    category: "Payments",
    title_en: "6. Fixed Petrol Allowance (₹40/day)",
    title_hi: "6. निश्चित पेट्रोल भत्ता (₹40 प्रति दिन)",
    content_en:
      "Petrol allowance is fixed at ₹40 per qualifying working day, only when the employee brings their own bike. No distance or KM condition applies.",
    content_hi:
      "केवल अपनी बाइक लाने पर योग्य कार्य दिवस के लिए ₹40 प्रति दिन निश्चित पेट्रोल भत्ता मिलेगा। दूरी की कोई शर्त नहीं है।",
  },
  {
    rule_key: "rule-summer-uniform",
    category: "Uniform & Conduct",
    title_en: "7. Summer Uniform",
    title_hi: "7. गर्मी की यूनिफॉर्म",
    content_en: "Summer uniform: T-shirt, jeans, and shoes.",
    content_hi: "गर्मियों में टी-शर्ट, जींस और जूते पहनना अनिवार्य है।",
  },
  {
    rule_key: "rule-winter-uniform",
    category: "Uniform & Conduct",
    title_en: "8. Winter Uniform",
    title_hi: "8. सर्दी की यूनिफॉर्म",
    content_en: "Winter uniform: Hoodie, jeans, and shoes.",
    content_hi: "सर्दियों में हुडी, जींस और जूते पहनना अनिवार्य है।",
  },
  {
    rule_key: "rule-uniform-fine",
    category: "Uniform & Conduct",
    title_en: "9. Uniform Violation Fine (₹100)",
    title_hi: "9. यूनिफॉर्म न पहनने पर ₹100 जुर्माना",
    content_en:
      "Not wearing the required uniform results in a fixed ₹100 fine.",
    content_hi: "निर्धारित यूनिफॉर्म न पहनने पर ₹100 का जुर्माना लगाया जाएगा।",
  },
  {
    rule_key: "rule-off-season-work",
    category: "Equipment Care",
    title_en: "10. Off-Season Store & Maintenance Work",
    title_hi: "10. ऑफ-सीजन स्टोर एवं रखरखाव कार्य",
    content_en:
      "During off-season, employees must report to the store for cleaning, repair, and maintenance work when assigned.",
    content_hi:
      "ऑफ-सीजन के दौरान सौंपे गए सफाई, मरम्मत और रखरखाव कार्य के लिए कर्मचारियों को स्टोर पर रिपोर्ट करना होगा।",
  },
  {
    rule_key: "rule-digital-agreement",
    category: "General",
    title_en: "11. Mandatory Digital Agreement & Signature",
    title_hi: "11. डिजिटल सहमति और हस्ताक्षर अनिवार्य",
    content_en:
      "Digital signature and agreement acceptance are mandatory before accessing the dashboard.",
    content_hi:
      "डैशबोर्ड उपयोग करने से पहले डिजिटल हस्ताक्षर और नियमों की सहमति अनिवार्य है।",
  },
];
