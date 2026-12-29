export type CourseCollegeCode = 'CBGA' | 'CAS' | 'CEAC' | 'CED' | 'CHS' | 'LAW';

export interface NdmuCourseOption {
  code: string;
  name: string;
  college: CourseCollegeCode;
}

export const NDMU_COURSES: NdmuCourseOption[] = [
  // 1. College of Business, Governance, and Accountancy (CBGA)
  { code: 'BSACCTCY', name: 'BS Accountancy', college: 'CBGA' },
  { code: 'BSMA', name: 'BS Management Accounting', college: 'CBGA' },
  { code: 'BPA', name: 'Bachelor of Public Administration', college: 'CBGA' },
  {
    code: 'BSBA(WS)-MM',
    name: 'BS Business Administration – Marketing Management (Weekend Class)',
    college: 'CBGA',
  },
  {
    code: 'BSBA-FINMGT',
    name: 'BS Business Administration – Financial Management',
    college: 'CBGA',
  },
  {
    code: 'BSBA-HRDM',
    name: 'BS Business Administration – Human Resource Development Management',
    college: 'CBGA',
  },
  {
    code: 'BSBA-MKTMG',
    name: 'BS Business Administration – Marketing Management',
    college: 'CBGA',
  },
  { code: 'BSHM', name: 'BS Hospitality Management', college: 'CBGA' },

  // 2. College of Arts and Sciences (CAS)
  { code: 'BA-COMM', name: 'BA Communication', college: 'CAS' },
  { code: 'BA-PHILO', name: 'BA Philosophy', college: 'CAS' },
  { code: 'BA-POLSC', name: 'BA Political Science', college: 'CAS' },
  { code: 'BA-PSYC', name: 'BA Psychology', college: 'CAS' },

  // 3. College of Engineering, Architecture, and Computing (CEAC)
  { code: 'BLIS', name: 'Bachelor of Library and Information Science', college: 'CEAC' },
  { code: 'BSCS', name: 'BS Computer Science', college: 'CEAC' },
  { code: 'BSIT', name: 'BS Information Technology', college: 'CEAC' },
  { code: 'BSARCH', name: 'BS Architecture', college: 'CEAC' },
  { code: 'BSCE', name: 'BS Civil Engineering', college: 'CEAC' },
  { code: 'BSCE-SE', name: 'BS Civil Engineering – Structural Engineering', college: 'CEAC' },
  { code: 'BSCOMP E', name: 'BS Computer Engineering', college: 'CEAC' },
  { code: 'BSECE', name: 'BS Electronics Engineering', college: 'CEAC' },
  { code: 'BSELEC E', name: 'BS Electrical Engineering', college: 'CEAC' },

  // 4. College of Education (CED)
  { code: 'BEED', name: 'Bachelor of Elementary Education', college: 'CED' },
  { code: 'BPED', name: 'Bachelor of Physical Education', college: 'CED' },
  { code: 'BSED-BIOSCI', name: 'BS Secondary Education – Biological Science', college: 'CED' },
  { code: 'BSED-ENGL', name: 'BS Secondary Education – English', college: 'CED' },
  { code: 'BSED-FIL', name: 'BS Secondary Education – Filipino', college: 'CED' },
  { code: 'BSED-MATH', name: 'BS Secondary Education – Mathematics', college: 'CED' },
  { code: 'BSED-PHYSCI', name: 'BS Secondary Education – Physical Science', college: 'CED' },
  { code: 'BSED-RE', name: 'BS Secondary Education – Religious Education', college: 'CED' },
  { code: 'BSED-SCI', name: 'BS Secondary Education – Science', college: 'CED' },
  { code: 'BSED-SS', name: 'BS Secondary Education – Social Studies', college: 'CED' },

  // 5. College of Health Sciences & College of Law
  { code: 'BSMEDTECH', name: 'BS Medical Technology', college: 'CHS' },
  { code: 'JD', name: 'Juris Doctor (College of Law)', college: 'LAW' },
];
