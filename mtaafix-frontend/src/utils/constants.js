// MTAAFIX System Constants

export const INCIDENT_TYPES = [
  {
    id: 'FIRE',
    name: 'Fire Outbreak',
    nameSwahili: 'Mlipuko wa Moto',
    description: 'Moto katika makazi, misitu, au vituo vya biashara',
    department: 'Fire and Rescue Services',
    departmentSwahili: 'Jeshi la Zimamoto na Uokoaji',
    icon: 'Flame',
    color: '#EF4444',
    bg: '#FEF2F2'
  },
  {
    id: 'VIOLENCE',
    name: 'Violence & Disturbance',
    nameSwahili: 'Vurugu na Uvunjifu wa Amani',
    description: 'Migogoro ya kijamii, fujo au uvunjifu wa usalama',
    department: 'Tanzania Police Force',
    departmentSwahili: 'Jeshi la Polisi Tanzania',
    icon: 'ShieldAlert',
    color: '#F97316',
    bg: '#FFF7ED'
  },
  {
    id: 'THEFT',
    name: 'Theft & Robbery',
    nameSwahili: 'Wizi na Ujambazi',
    description: 'Wizi wa mali, kuvunjiwa nyumba, au uporaji',
    department: 'Tanzania Police Force',
    departmentSwahili: 'Jeshi la Polisi Tanzania',
    icon: 'Lock',
    color: '#EAB308',
    bg: '#FEFCE8'
  },
  {
    id: 'WATER_LEAKAGE',
    name: 'Water Pipe Leakage',
    nameSwahili: 'Mipasuko ya Mabomba ya Maji',
    description: 'Mabomba yaliyopasuka, uvujaji au kukatika kwa maji',
    department: 'Water Authority (DAWASA/DUWASA)',
    departmentSwahili: 'Mamlaka ya Maji (DAWASA/DUWASA)',
    icon: 'Droplets',
    color: '#06B6D4',
    bg: '#ECFEFF'
  },
  {
    id: 'WASTE_MANAGEMENT',
    name: 'Waste & Garbage',
    nameSwahili: 'Taka na Usafi wa Mazingira',
    description: 'Kutotupwa kwa taka, madampo yasiyo rasmi, mitaro',
    department: 'Municipal Council',
    departmentSwahili: 'Halmashauri ya Manispaa',
    icon: 'Trash2',
    color: '#84CC16',
    bg: '#F7FEE7'
  },
  {
    id: 'ROAD_ACCIDENT',
    name: 'Road Accident',
    nameSwahili: 'Ajali ya Barabarani',
    description: 'Ajali za vyombo vya moto, barabara zilizoziba',
    department: 'Police & Health Services',
    departmentSwahili: 'Polisi na Huduma za Afya',
    icon: 'Car',
    color: '#DC2626',
    bg: '#FEE2E2'
  },
  {
    id: 'MEDICAL_EMERGENCY',
    name: 'Medical Emergency',
    nameSwahili: 'Dharura ya Matibabu',
    description: 'Wagonjwa wa dharura, uhitaji wa gari la wagonjwa',
    department: 'Health & Emergency Services',
    departmentSwahili: 'Huduma za Afya na Dharura',
    icon: 'Activity',
    color: '#EC4899',
    bg: '#FDF2F8'
  },
  {
    id: 'DAMAGED_INFRASTRUCTURE',
    name: 'Damaged Infrastructure',
    nameSwahili: 'Miundombinu Iliyoharibika',
    description: 'Mashimo barabarani, madaraja, nguzo za umeme',
    department: 'Municipal / TARURA / TANROADS',
    departmentSwahili: 'Manispaa / TARURA / TANROADS',
    icon: 'AlertTriangle',
    color: '#8B5CF6',
    bg: '#F5F3FF'
  },
  {
    id: 'OTHER',
    name: 'Other Incidents',
    nameSwahili: 'Matukio Mengine',
    description: 'Kero nyingine yoyote ya kijamii au miundombinu',
    department: 'Responsible Local Authority',
    departmentSwahili: 'Mamlaka Husika ya Eneo',
    icon: 'HelpCircle',
    color: '#6B7280',
    bg: '#F3F4F6'
  }
];

export const INCIDENT_STATUSES = {
  PENDING: { label: 'Inasubiri', labelEn: 'Pending', badgeClass: 'badge-pending' },
  ACKNOWLEDGED: { label: 'Imepokelewa', labelEn: 'Acknowledged', badgeClass: 'badge-acknowledged' },
  UNDER_REVIEW: { label: 'Inachunguzwa', labelEn: 'Under Review', badgeClass: 'badge-under_review' },
  IN_PROGRESS: { label: 'Inashughulikiwa', labelEn: 'In Progress', badgeClass: 'badge-in_progress' },
  RESOLVED: { label: 'Imetatuliwa', labelEn: 'Resolved', badgeClass: 'badge-resolved' },
  REJECTED: { label: 'Imekataliwa', labelEn: 'Rejected', badgeClass: 'badge-rejected' }
};

export const INCIDENT_PRIORITIES = {
  LOW: { label: 'Chini (Low)', badgeClass: 'badge-priority-low' },
  MEDIUM: { label: 'Kati (Medium)', badgeClass: 'badge-priority-medium' },
  HIGH: { label: 'Juu (High)', badgeClass: 'badge-priority-high' },
  CRITICAL: { label: 'Dharura Kubwa (Critical)', badgeClass: 'badge-priority-critical' }
};

export const TANZANIA_REGIONS = [
  'Arusha', 'Dar es Salaam', 'Dodoma', 'Geita', 'Iringa', 'Kagera',
  'Katavi', 'Kigoma', 'Kilimanjaro', 'Lindi', 'Manyara', 'Mara',
  'Mbeya', 'Morogoro', 'Mtwara', 'Mwanza', 'Njombe', 'Pemba North',
  'Pemba South', 'Pwani', 'Rukwa', 'Ruvuma', 'Shinyanga', 'Simiyu',
  'Singida', 'Songwe', 'Tabora', 'Tanga', 'Zanzibar Central/South',
  'Zanzibar North', 'Zanzibar Urban/West'
];

// Default map center: Dar es Salaam, Tanzania
export const DEFAULT_MAP_CENTER = [-6.7885, 39.2083];
export const DEFAULT_MAP_ZOOM = 13;

export const REGION_COORDINATES = {
  'Dar es Salaam': [-6.7885, 39.2083],
  'Dodoma': [-6.1630, 35.7516],
  'Arusha': [-3.3869, 36.6830],
  'Mwanza': [-2.5164, 32.9175],
  'Mbeya': [-8.9094, 33.4608],
  'Morogoro': [-6.8278, 37.6591],
  'Tanga': [-5.0689, 39.0988],
  'Kilimanjaro': [-3.3411, 37.3333],
  'Zanzibar Urban/West': [-6.1659, 39.2026],
  'Pwani': [-6.9142, 38.9248],
  'Tabora': [-5.0162, 32.8266],
  'Kigoma': [-4.8769, 29.6267],
  'Iringa': [-7.7731, 35.6944],
  'Mtwara': [-10.2736, 40.1828],
  'Shinyanga': [-3.6635, 33.4212],
  'Kagera': [-1.3276, 31.8123],
  'Mara': [-1.5034, 33.8055]
};
