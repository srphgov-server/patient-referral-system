/**
 * Application Configuration & Default Reference Data
 * Used as initial defaults and reset fallback for List Management.
 */

const APP_CONFIG = {
  DEFAULT_GAS_URL: 'https://script.google.com/macros/s/AKfycbzqTgCEVa3VErePfrQzm49-PARo7iZPBm1d8Qs1O69dlwfPviLnsnyTfFRogeGKuwiu0w/exec',
  DEFAULT_LOGO_PATH: 'image/logo.svg',
  STORAGE_KEYS: {
    RECORDS: 'patient_referrals_demo_v1',
    LISTS: 'patient_referrals_lists_v1',
    USERS_DATA: 'patient_referrals_users_v1',
    SESSION: 'patient_referrals_session_v1',
    BRANDING: 'patient_referrals_branding_v1',
    LANG: 'patient_referrals_lang',
    GAS_URL: 'patient_referrals_gas_url',
    ACTIVE_VIEW: 'patient_referrals_active_view'
  },
  DEFAULT_PAGE_SIZE: 10
};

const ALL_PERMISSIONS = [
  { id: 'referrals:view', km: 'មើលបញ្ជីបញ្ជូនជំងឺ', en: 'View Referrals' },
  { id: 'referrals:create', km: 'បញ្ចូលកំណត់ត្រាថ្មី', en: 'Create Referrals' },
  { id: 'referrals:edit', km: 'កែប្រែកំណត់ត្រា', en: 'Edit Referrals' },
  { id: 'referrals:delete', km: 'លុបកំណត់ត្រា', en: 'Delete Referrals' },
  { id: 'referrals:export', km: 'ទាញយក CSV', en: 'Export CSV' },
  { id: 'lists:manage', km: 'គ្រប់គ្រងបញ្ជីមូលដ្ឋាន', en: 'Manage Master Lists' },
  { id: 'users:manage', km: 'គ្រប់គ្រងអ្នកប្រើប្រាស់ និងតួនាទី', en: 'Manage Users & Roles' },
  { id: 'settings:manage', km: 'ការកំណត់ Google Sheet', en: 'Manage Settings' }
];

const DEFAULT_ROLES = [
  {
    id: 'admin',
    km: 'អ្នកគ្រប់គ្រងប្រព័ន្ធ (Admin)',
    en: 'Administrator',
    isSystem: true,
    permissions: ALL_PERMISSIONS.map((p) => p.id)
  },
  {
    id: 'doctor',
    km: 'គ្រូពេទ្យ (Doctor)',
    en: 'Doctor',
    isSystem: false,
    permissions: ['referrals:view', 'referrals:create', 'referrals:edit', 'referrals:export']
  },
  {
    id: 'staff',
    km: 'បុគ្គលិកបញ្ចូលទិន្នន័យ (Staff)',
    en: 'Data Entry Staff',
    isSystem: false,
    permissions: ['referrals:view', 'referrals:create', 'referrals:export']
  },
  {
    id: 'viewer',
    km: 'អ្នកត្រួតពិនិត្យ (Viewer)',
    en: 'Viewer',
    isSystem: false,
    permissions: ['referrals:view', 'referrals:export']
  }
];

const DEFAULT_USERS = [
  {
    id: 'usr_admin',
    fullName: 'System Administrator',
    username: 'admin',
    passwordHash: '', // Initialized on first load from 'admin123'
    roleId: 'admin',
    departmentId: '',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'usr_staff',
    fullName: 'Data Entry Staff',
    username: 'staff',
    passwordHash: '', // Initialized on first load from 'staff123'
    roleId: 'staff',
    departmentId: 'emergency',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

const DEFAULT_DEPARTMENTS = [
  { id: 'emergency', km: 'សង្គ្រោះបន្ទាន់ (Emergency)', en: 'Emergency' },
  { id: 'general_med', km: 'ជំងឺទូទៅ (General Medicine)', en: 'General Medicine' },
  { id: 'surgery', km: 'វះកាត់ (Surgery)', en: 'Surgery' },
  { id: 'pediatrics', km: 'កុមារ (Pediatrics)', en: 'Pediatrics' },
  { id: 'obgyn', km: 'សម្ភព និងរោគស្ត្រី (OB-GYN)', en: 'OB-GYN' },
  { id: 'icu', km: 'សង្គ្រោះធ្ងន់ (ICU)', en: 'Intensive Care Unit (ICU)' },
  { id: 'orthopedics', km: 'ឆ្អឹង (Orthopedics)', en: 'Orthopedics' },
  { id: 'ophthalmology', km: 'ភ្នែក (Ophthalmology)', en: 'Ophthalmology' },
  { id: 'ent', km: 'ត្រចៀក ច្រមុះ បំពង់ក (ENT)', en: 'ENT' },
  { id: 'infectious', km: 'ជំងឺឆ្លង (Infectious Disease)', en: 'Infectious Disease' }
];

const DEFAULT_OPERATIONAL_DISTRICTS = {
  kralanh: {
    km: 'ស្រុកប្រតិបត្តិក្រឡាញ់',
    en: 'Kralanh OD',
    facilities: [
      { id: 'kr_rh', km: 'មន្ទីរពេទ្យបង្អែកក្រឡាញ់', en: 'Kralanh Referral Hospital' },
      { id: 'kr_hc', km: 'មណ្ឌលសុខភាពក្រឡាញ់', en: 'Kralanh Health Center' },
      { id: 'kr_kampong_thkov', km: 'មណ្ឌលសុខភាពកំពង់ថ្កូវ', en: 'Kampong Thkov Health Center' },
      { id: 'kr_chanlas_dai', km: 'មណ្ឌលសុខភាពចន្លាស់ដៃ', en: 'Chanlas Dai Health Center' },
      { id: 'kr_snuol', km: 'មណ្ឌលសុខភាពស្នួល', en: 'Snuol Health Center' },
      { id: 'kr_sranal', km: 'មណ្ឌលសុខភាពស្រណាល', en: 'Sranal Health Center' },
      { id: 'kr_sensok', km: 'មណ្ឌលសុខភាពសែនសុខ', en: 'Sen Sok Health Center' },
      { id: 'kr_roeul', km: 'មណ្ឌលសុខភាពរើល', en: 'Roeul Health Center' },
      { id: 'kr_other', km: 'ផ្សេងៗ (ស្រុកប្រតិបត្តិក្រឡាញ់)', en: 'Other (Kralanh OD)' }
    ]
  },
  siem_reap: {
    km: 'ស្រុកប្រតិបត្តិសៀមរាប',
    en: 'Siem Reap OD',
    facilities: [
      { id: 'sr_rh', km: 'មន្ទីរពេទ្យបង្អែកខេត្តសៀមរាប', en: 'Siem Reap Provincial Referral Hospital' },
      { id: 'sr_hc', km: 'មណ្ឌលសុខភាពសៀមរាប', en: 'Siem Reap Health Center' },
      { id: 'sr_kouk_chak', km: 'មណ្ឌលសុខភាពគោកចក', en: 'Kouk Chak Health Center' },
      { id: 'sr_sla_kram', km: 'មណ្ឌលសុខភាពស្លក្រាម', en: 'Sla Kram Health Center' },
      { id: 'sr_svay_dangkum', km: 'មណ្ឌលសុខភាពស្វាយដង្គំ', en: 'Svay Dangkum Health Center' },
      { id: 'sr_sala_kamraeuk', km: 'មណ្ឌលសុខភាពសាលាកំរើក', en: 'Sala Kamraeuk Health Center' },
      { id: 'sr_chreav', km: 'មណ្ឌលសុខភាពជ្រាវ', en: 'Chreav Health Center' },
      { id: 'sr_nokor_thum', km: 'មណ្ឌលសុខភាពនគរធំ', en: 'Nokor Thum Health Center' },
      { id: 'sr_bakong', km: 'មណ្ឌលសុខភាពបាគង', en: 'Bakong Health Center' },
      { id: 'sr_puok', km: 'មណ្ឌលសុខភាពពួក', en: 'Puok Health Center' },
      { id: 'sr_tuek_vil', km: 'មណ្ឌលសុខភាពទឹកវិល', en: 'Tuek Vil Health Center' },
      { id: 'sr_other', km: 'ផ្សេងៗ (ស្រុកប្រតិបត្តិសៀមរាប)', en: 'Other (Siem Reap OD)' }
    ]
  },
  sotr_nikum: {
    km: 'ស្រុកប្រតិបត្តិសូត្រនិគមន៍',
    en: 'Sotr Nikum OD',
    facilities: [
      { id: 'sn_rh', km: 'មន្ទីរពេទ្យបង្អែកសូត្រនិគមន៍', en: 'Sotr Nikum Referral Hospital' },
      { id: 'sn_dam_dek', km: 'មណ្ឌលសុខភាពដំដែក', en: 'Dam Dek Health Center' },
      { id: 'sn_kampong_khleang', km: 'មណ្ឌលសុខភាពកំពង់ឃ្លាំង', en: 'Kampong Khleang Health Center' },
      { id: 'sn_dan_run', km: 'មណ្ឌលសុខភាពដានរុន', en: 'Dan Run Health Center' },
      { id: 'sn_khnar_pou', km: 'មណ្ឌលសុខភាពខ្នារពោធិ៍', en: 'Khnar Pou Health Center' },
      { id: 'sn_popel', km: 'មណ្ឌលសុខភាពពពេល', en: 'Popel Health Center' },
      { id: 'sn_samraong', km: 'មណ្ឌលសុខភាពសំរោង', en: 'Samraong Health Center' },
      { id: 'sn_ta_yaek', km: 'មណ្ឌលសុខភាពតាយ៉ែក', en: 'Ta Yaek Health Center' },
      { id: 'sn_chi_kraeng', km: 'មណ្ឌលសុខភាពជីក្រែង', en: 'Chi Kraeng Health Center' },
      { id: 'sn_other', km: 'ផ្សេងៗ (ស្រុកប្រតិបត្តិសូត្រនិគមន៍)', en: 'Other (Sotr Nikum OD)' }
    ]
  },
  angkor_chum: {
    km: 'ស្រុកប្រតិបត្តិអង្គរជុំ',
    en: 'Angkor Chum OD',
    facilities: [
      { id: 'ac_rh', km: 'មន្ទីរពេទ្យបង្អែកអង្គរជុំ', en: 'Angkor Chum Referral Hospital' },
      { id: 'ac_char_chhuk', km: 'មណ្ឌលសុខភាពចារឈូក', en: 'Char Chhuk Health Center' },
      { id: 'ac_kouk_doung', km: 'មណ្ឌលសុខភាពគោកដូង', en: 'Kouk Doung Health Center' },
      { id: 'ac_koul', km: 'មណ្ឌលសុខភាពគោល', en: 'Koul Health Center' },
      { id: 'ac_nokor_pheas', km: 'មណ្ឌលសុខភាពនគរភាស', en: 'Nokor Pheas Health Center' },
      { id: 'ac_srae_khvav', km: 'មណ្ឌលសុខភាពស្រែខ្វាវ', en: 'Srae Khvav Health Center' },
      { id: 'ac_ta_saom', km: 'មណ្ឌលសុខភាពតាសោម', en: 'Ta Saom Health Center' },
      { id: 'ac_varin', km: 'មណ្ឌលសុខភាពវ៉ារិន', en: 'Varin Health Center' },
      { id: 'ac_other', km: 'ផ្សេងៗ (ស្រុកប្រតិបត្តិអង្គរជុំ)', en: 'Other (Angkor Chum OD)' }
    ]
  }
};

const DEFAULT_DOCTORS = [
  { id: 'dr_sokha', departmentId: 'emergency', km: 'វេជ្ជបណ្ឌិត សុខា', en: 'Dr. Sokha' },
  { id: 'dr_dara', departmentId: 'general_med', km: 'វេជ្ជបណ្ឌិត តារា', en: 'Dr. Dara' },
  { id: 'dr_chantrea', departmentId: 'obgyn', km: 'វេជ្ជបណ្ឌិត ចន្ទ្រា', en: 'Dr. Chantrea' },
  { id: 'dr_vanna', departmentId: 'pediatrics', km: 'វេជ្ជបណ្ឌិត វណ្ណា', en: 'Dr. Vanna' }
];

const DEFAULT_OTHER_HOSPITALS = [
  { id: 'hosp_battambang', km: 'មន្ទីរពេទ្យបង្អែកខេត្តបាត់ដំបង', en: 'Battambang Provincial Hospital' },
  { id: 'hosp_banteay_meanchey', km: 'មន្ទីរពេទ្យបង្អែកមិត្តភាពកម្ពុជា-ជប៉ុន មង្គលបូរី', en: 'Mongkol Borey Provincial Hospital' },
  { id: 'hosp_kampong_thom', km: 'មន្ទីរពេទ្យបង្អែកខេត្តកំពង់ធំ', en: 'Kampong Thom Provincial Hospital' },
  { id: 'hosp_preah_vihear', km: 'មន្ទីរពេទ្យបង្អែកខេត្តព្រះវិហារ (១៦ មករា)', en: 'Preah Vihear Provincial Hospital' },
  { id: 'hosp_oddar_meanchey', km: 'មន្ទីរពេទ្យបង្អែកខេត្តឧត្តរមានជ័យ', en: 'Oddar Meanchey Provincial Hospital' }
];

const DEFAULT_DESTINATION_HOSPITALS = [
  { id: 'dest_calmette', km: 'មន្ទីរពេទ្យកាល់ម៉ែត', en: 'Calmette Hospital' },
  { id: 'dest_kantha_bopha', km: 'មន្ទីរពេទ្យគន្ធបុប្ផា', en: 'Kantha Bopha Hospital' },
  { id: 'dest_khmer_soviet', km: 'មន្ទីរពេទ្យមិត្តភាពខ្មែរ-សូវៀត', en: 'Khmer-Soviet Friendship Hospital' },
  { id: 'dest_kossamak', km: 'មន្ទីរពេទ្យព្រះកុសុមៈ', en: 'Preah Kossamak Hospital' },
  { id: 'dest_national_pediatric', km: 'មន្ទីរពេទ្យកុមារជាតិ', en: 'National Pediatric Hospital' },
  { id: 'dest_angkor_children', km: 'មន្ទីរពេទ្យកុមារអង្គរ', en: 'Angkor Hospital for Children' },
  { id: 'dest_siem_reap_rh', km: 'មន្ទីរពេទ្យបង្អែកខេត្តសៀមរាប', en: 'Siem Reap Provincial Referral Hospital' }
];

// Kept for backward-compatible display of legacy records
const LEGACY_DIAGNOSES = [
  { id: 'dengue', km: 'គ្រុនឈាម (Dengue Fever)', en: 'Dengue Fever' },
  { id: 'pneumonia', km: 'រលាកសួត (Pneumonia)', en: 'Pneumonia' },
  { id: 'hypertension', km: 'លើសឈាមធ្ងន់ធ្ងរ (Hypertensive Crisis)', en: 'Hypertensive Crisis' },
  { id: 'diabetes', km: 'ទឹកនោមផ្អែមមានផលវិបាក (Diabetes Complications)', en: 'Diabetes Complications' },
  { id: 'appendicitis', km: 'រលាកខ្នែងពោះវៀន (Acute Appendicitis)', en: 'Acute Appendicitis' },
  { id: 'trauma', km: 'របួសគ្រោះថ្នាក់ចរាចរណ៍ / ប៉ះទង្គិច (Trauma)', en: 'Trauma / Accident' },
  { id: 'obstetric', km: 'ផលវិបាកសម្ភព (Obstetric Complication)', en: 'Obstetric Complication' },
  { id: 'stroke', km: 'គ្រោះថ្នាក់សរសៃឈាមខួរក្បាល (Stroke)', en: 'Stroke' },
  { id: 'sepsis', km: 'ការឆ្លងរោគក្នុងឈាម (Sepsis)', en: 'Sepsis' },
  { id: 'gastroenteritis', km: 'រាគរូសធ្ងន់ធ្ងរ / រលាកក្រពះពោះវៀន (Severe Gastroenteritis)', en: 'Severe Gastroenteritis' },
  { id: 'cardiac', km: 'ជំងឺបេះដូង (Acute Cardiac Event)', en: 'Acute Cardiac Event' },
  { id: 'renal', km: 'ខ្សោយតម្រងនោម (Renal Failure)', en: 'Renal Failure' },
  { id: 'other', km: 'ផ្សេងៗ (សូមបញ្ជាក់)', en: 'Other (Specify)' }
];
