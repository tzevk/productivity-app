const t = (title, status = 'todo', priority = 'medium', tag = '') => ({
  title, status, priority, tags: tag ? [tag] : [],
})

export const seed = () => ({
  projects: [
    {
      id: 'lms', name: 'SIT Learning Portal', note: 'LMS, elearn.suvidya.ac.in', color: '#163d7a',
      tasks: [
        t('Fees exclusive of GST', 'done', 'medium', 'Billing'),
        t('30 day validity, 90 day SIT extension, 10 day video window', 'done', 'medium', 'Rules'),
        t('Two free trial videos after sign up', 'done', 'medium', 'Content'),
        t('No refund policy at checkout', 'done', 'medium', 'Legal'),
        t('Grading system A+ / A / B / C', 'done', 'medium', 'Exams'),
        t('Email, SMS and WhatsApp provider (on hold until SIT picks one)', 'todo', 'low', 'Comms'),
        t('Day wise tests from BME question bank', 'done', 'medium', 'Exams'),
        t('Remove doubt session', 'done', 'low', 'Content'),
        t('Confirm paywall matches SIT admission form', 'doing', 'high', 'Billing'),
        t('Legal pages: lawyer review, then upload PDFs', 'doing', 'high', 'Legal'),
        t('Testing and debugging', 'done', 'medium', 'QA'),
        t('Single use discount coupons', 'done', 'medium', 'Billing'),
        t('Admin manual: add Exams, Notes, Sessions, Leads, Statements, Legal, 10 day rule', 'doing', 'medium', 'Docs'),
        t('Certificates: Mayur Jagtap Sir trainer account and signature', 'doing', 'high', 'Certificates'),
        t('Download notes with watermark', 'done', 'medium', 'Content'),
        t('Free doubt solving and career counselling page', 'done', 'medium', 'Content'),
        t('In-house training button: enter Calendly level 2 link', 'doing', 'medium', 'Leads'),
        t('Pay videographer', 'todo', 'medium', 'Ops'),
        t('Create flyer', 'todo', 'medium', 'Marketing'),
        t('Sync not enrolled sign ups to SIT Manager', 'doing', 'medium', 'Leads'),
        t('Trainer revenue share statements', 'done', 'medium', 'Billing'),
        t('Launch: enter SIT GST details', 'todo', 'high', 'Launch'),
        t('Launch: name the Grievance Officer', 'todo', 'high', 'Launch'),
        t('Launch: provide UPI ID', 'todo', 'low', 'Launch'),
        t('Launch: change super admin and server root passwords', 'todo', 'high', 'Launch'),
        t('Launch: rotate Razorpay secret and set webhook', 'todo', 'high', 'Launch'),
        t('Launch: allow outbound SMTP in CSF', 'todo', 'medium', 'Launch'),
        t('Launch: off-server backups', 'todo', 'high', 'Launch'),
        t('Launch: close MariaDB 3306, FTP 21, restrict Webuzo 2005', 'todo', 'high', 'Launch'),
        t('Launch: remove QA test data', 'todo', 'medium', 'Launch'),
        t('Verify invoice and statement PDFs with real data', 'todo', 'medium', 'QA'),
      ],
    },
    {
      id: 'sitm', name: 'SIT Manager', note: 'Internal management system', color: '#3a7a48',
      tasks: [
        t('Merge feature/elearn-signups branch', 'todo', 'high', 'Leads'),
        t('Add Not enrolled leads view', 'todo', 'high', 'Leads'),
      ],
    },
    { id: 'accent', name: 'Accent CRM', note: 'CRM', color: '#9a3149', tasks: [] },
    { id: 'quarry', name: 'Quarry App', note: 'Quarry operations', color: '#c98f22', tasks: [] },
  ],
})
