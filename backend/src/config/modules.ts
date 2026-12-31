export interface ErpModuleDef {
  number: number;
  code: string;
  name: string;
  nameMr: string;
  routePath: string;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  status: 'ACTIVE' | 'IN_PROGRESS' | 'PLANNED';
  requiredPermission: string;
  cooperativeOnly?: boolean;
  distilleryOnly?: boolean;
  cogenOnly?: boolean;
}

export const ERP_MODULES: ErpModuleDef[] = [
  { number: 1, code: 'EXECUTIVE_DASHBOARD', name: 'Executive Dashboard', nameMr: 'कार्यकारी डॅशबोर्ड', routePath: '/dashboard', phase: 1, status: 'ACTIVE', requiredPermission: 'dashboard:view' },
  { number: 2, code: 'CANE_FARMER', name: 'Cane & Farmer Management', nameMr: 'ऊस व शेतकरी व्यवस्थापन', routePath: '/farmers', phase: 2, status: 'ACTIVE', requiredPermission: 'farmer:view' },
  { number: 3, code: 'AGRICULTURE', name: 'Agriculture & Cane Development', nameMr: 'कृषी व ऊस विकास', routePath: '/agriculture', phase: 2, status: 'ACTIVE', requiredPermission: 'agri:view' },
  { number: 4, code: 'CANE_PROCUREMENT', name: 'Cane Procurement', nameMr: 'ऊस खरेदी व पुरवठा', routePath: '/procurement', phase: 2, status: 'ACTIVE', requiredPermission: 'procurement:view' },
  { number: 5, code: 'WEIGHBRIDGE', name: 'Weighbridge & Gate Management', nameMr: 'काटा व गेट व्यवस्थापन', routePath: '/weighbridge', phase: 2, status: 'ACTIVE', requiredPermission: 'weighbridge:operate' },
  { number: 6, code: 'CANE_BILLING', name: 'Cane Billing & Farmer Payments', nameMr: 'ऊस बिल व शेतकरी पेमेंट', routePath: '/cane-billing', phase: 2, status: 'ACTIVE', requiredPermission: 'billing:view' },
  { number: 7, code: 'HARVESTING_TRANSPORT', name: 'Harvesting & Transportation', nameMr: 'तोडणी व वाहतूक', routePath: '/harvesting', phase: 2, status: 'ACTIVE', requiredPermission: 'harvesting:view' },
  { number: 8, code: 'PRODUCTION', name: 'Production Management', nameMr: 'उत्पादन व्यवस्थापन', routePath: '/production', phase: 3, status: 'ACTIVE', requiredPermission: 'production:view' },
  { number: 9, code: 'LABORATORY', name: 'Laboratory & Quality Control', nameMr: 'प्रयोगशाळा व गुणवत्ता नियंत्रण', routePath: '/laboratory', phase: 3, status: 'ACTIVE', requiredPermission: 'lab:view' },
  { number: 10, code: 'BOILER_STEAM', name: 'Boiler & Steam Management', nameMr: 'बॉयलर व वाफ व्यवस्थापन', routePath: '/boiler-power', phase: 3, status: 'ACTIVE', requiredPermission: 'boiler:view' },
  { number: 11, code: 'COGEN_POWER', name: 'Co-generation & Power', nameMr: 'सह-वीज निर्मिती व ऊर्जा', routePath: '/boiler-power', phase: 3, status: 'ACTIVE', requiredPermission: 'cogen:view', cogenOnly: true },
  { number: 12, code: 'DISTILLERY', name: 'Distillery & Ethanol', nameMr: 'डिस्टिलरी व इथेनॉल', routePath: '/distillery', phase: 3, status: 'ACTIVE', requiredPermission: 'distillery:view', distilleryOnly: true },
  { number: 13, code: 'BY_PRODUCTS', name: 'By-product Management', nameMr: 'उप-उत्पादन व्यवस्थापन', routePath: '/godown', phase: 3, status: 'ACTIVE', requiredPermission: 'godown:view' },
  { number: 14, code: 'FINISHED_GOODS', name: 'Finished Goods & Godown', nameMr: 'तयार माल व गोदाम', routePath: '/godown', phase: 3, status: 'ACTIVE', requiredPermission: 'godown:view' },
  { number: 15, code: 'SALES_DISPATCH', name: 'Sales & Dispatch', nameMr: 'विक्री व रवानगी', routePath: '/sales', phase: 4, status: 'ACTIVE', requiredPermission: 'sales:view' },
  { number: 16, code: 'PURCHASE', name: 'Purchase Management', nameMr: 'खरेदी व्यवस्थापन', routePath: '/purchase-stores', phase: 4, status: 'ACTIVE', requiredPermission: 'purchase:view' },
  { number: 17, code: 'STORES_INVENTORY', name: 'Stores & Inventory', nameMr: 'भांडार व साठा', routePath: '/purchase-stores', phase: 4, status: 'ACTIVE', requiredPermission: 'stores:view' },
  { number: 18, code: 'MECH_MAINTENANCE', name: 'Mechanical Maintenance', nameMr: 'यांत्रिक देखभाल', routePath: '/maintenance', phase: 5, status: 'ACTIVE', requiredPermission: 'maintenance:view' },
  { number: 19, code: 'ELEC_MAINTENANCE', name: 'Electrical Maintenance', nameMr: 'विद्युत देखभाल', routePath: '/maintenance', phase: 5, status: 'ACTIVE', requiredPermission: 'maintenance:view' },
  { number: 20, code: 'CIVIL_MAINTENANCE', name: 'Civil Maintenance', nameMr: 'स्थापत्य देखभाल', routePath: '/maintenance', phase: 5, status: 'ACTIVE', requiredPermission: 'maintenance:view' },
  { number: 21, code: 'FINANCE', name: 'Finance & Accounting', nameMr: 'वित्त व लेखा', routePath: '/finance', phase: 4, status: 'ACTIVE', requiredPermission: 'finance:view' },
  { number: 22, code: 'HR_PAYROLL', name: 'HR & Payroll', nameMr: 'मानव संसाधन व वेतन', routePath: '/hr-payroll', phase: 5, status: 'ACTIVE', requiredPermission: 'hr:view' },
  { number: 23, code: 'COOPERATIVE', name: 'Cooperative & Shareholder Management', nameMr: 'सहकारी व सभासद व्यवस्थापन', routePath: '/cooperative', phase: 5, status: 'ACTIVE', requiredPermission: 'cooperative:view', cooperativeOnly: true },
  { number: 24, code: 'FLEET', name: 'Fleet & Vehicle Management', nameMr: 'वाहन व ताफा व्यवस्थापन', routePath: '/fleet', phase: 5, status: 'ACTIVE', requiredPermission: 'fleet:view' },
  { number: 25, code: 'SAFETY_ENV', name: 'Safety & Environment', nameMr: 'सुरक्षा व पर्यावरण', routePath: '/safety-compliance', phase: 5, status: 'ACTIVE', requiredPermission: 'safety:view' },
  { number: 26, code: 'COMPLIANCE', name: 'Compliance & Statutory Management', nameMr: 'वैधानिक व अनुपालन', routePath: '/safety-compliance', phase: 5, status: 'ACTIVE', requiredPermission: 'compliance:view' },
  { number: 27, code: 'ADMINISTRATION', name: 'Administration & Document Management', nameMr: 'प्रशासन व दस्तऐवज', routePath: '/safety-compliance', phase: 5, status: 'ACTIVE', requiredPermission: 'admin_docs:view' },
  { number: 28, code: 'REPORTS', name: 'Reports & Analytics', nameMr: 'अहवाल व विश्लेषण', routePath: '/reports', phase: 6, status: 'ACTIVE', requiredPermission: 'reports:view' },
  { number: 29, code: 'APPROVALS', name: 'Approvals & Workflows', nameMr: 'मान्यता व कार्यप्रवाह', routePath: '/approvals', phase: 1, status: 'ACTIVE', requiredPermission: 'approval:view' },
  { number: 30, code: 'SYSTEM_ADMIN', name: 'System Administration', nameMr: 'प्रणाली प्रशासन', routePath: '/admin', phase: 1, status: 'ACTIVE', requiredPermission: 'admin:users' },
];
