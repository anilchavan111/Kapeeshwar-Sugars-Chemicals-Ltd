import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PERMISSIONS: Array<{ code: string; moduleCode: string; action: string; description: string }> = [
  { code: 'dashboard:view', moduleCode: 'EXECUTIVE_DASHBOARD', action: 'view', description: 'View Executive Dashboard' },
  { code: 'farmer:view', moduleCode: 'CANE_FARMER', action: 'view', description: 'View Farmer Master & Land Records' },
  { code: 'farmer:create', moduleCode: 'CANE_FARMER', action: 'create', description: 'Register new farmers' },
  { code: 'farmer:edit', moduleCode: 'CANE_FARMER', action: 'edit', description: 'Edit farmer records' },
  { code: 'farmer:approve', moduleCode: 'CANE_FARMER', action: 'approve', description: 'Approve farmer registrations' },
  { code: 'agri:view', moduleCode: 'AGRICULTURE', action: 'view', description: 'View Agriculture & Cane Development' },
  { code: 'procurement:view', moduleCode: 'CANE_PROCUREMENT', action: 'view', description: 'View Cane Procurement & FRP Rules' },
  { code: 'weighbridge:operate', moduleCode: 'WEIGHBRIDGE', action: 'create', description: 'Operate weighbridge & gate entries' },
  { code: 'billing:view', moduleCode: 'CANE_BILLING', action: 'view', description: 'View & process Cane Billing' },
  { code: 'harvesting:view', moduleCode: 'HARVESTING_TRANSPORT', action: 'view', description: 'View Harvesting & Transport' },
  { code: 'production:view', moduleCode: 'PRODUCTION', action: 'view', description: 'View & record Sugar Production' },
  { code: 'lab:view', moduleCode: 'LABORATORY', action: 'view', description: 'View & record Laboratory QC' },
  { code: 'boiler:view', moduleCode: 'BOILER_STEAM', action: 'view', description: 'View Boiler & Steam' },
  { code: 'cogen:view', moduleCode: 'COGEN_POWER', action: 'view', description: 'View Co-generation & Power' },
  { code: 'distillery:view', moduleCode: 'DISTILLERY', action: 'view', description: 'View Distillery & Ethanol' },
  { code: 'godown:view', moduleCode: 'FINISHED_GOODS', action: 'view', description: 'View Godown & By-Products' },
  { code: 'sales:view', moduleCode: 'SALES_DISPATCH', action: 'view', description: 'View Sales & Dispatch' },
  { code: 'purchase:view', moduleCode: 'PURCHASE', action: 'view', description: 'View Purchase Management' },
  { code: 'stores:view', moduleCode: 'STORES_INVENTORY', action: 'view', description: 'View Stores & Inventory' },
  { code: 'maintenance:view', moduleCode: 'MECH_MAINTENANCE', action: 'view', description: 'View Maintenance Work Orders' },
  { code: 'finance:view', moduleCode: 'FINANCE', action: 'view', description: 'View financial ledgers and summaries' },
  { code: 'hr:view', moduleCode: 'HR_PAYROLL', action: 'view', description: 'View HR & Payroll' },
  { code: 'cooperative:view', moduleCode: 'COOPERATIVE', action: 'view', description: 'View Cooperative & Shareholders' },
  { code: 'fleet:view', moduleCode: 'FLEET', action: 'view', description: 'View Fleet & Vehicles' },
  { code: 'safety:view', moduleCode: 'SAFETY_ENV', action: 'view', description: 'View Safety & Environment' },
  { code: 'compliance:view', moduleCode: 'COMPLIANCE', action: 'view', description: 'View Compliance & Statutory' },
  { code: 'admin_docs:view', moduleCode: 'ADMINISTRATION', action: 'view', description: 'View Administration & Docs' },
  { code: 'approval:view', moduleCode: 'APPROVALS', action: 'view', description: 'View approval queue' },
  { code: 'approval:approve', moduleCode: 'APPROVALS', action: 'approve', description: 'Approve workflow requests' },
  { code: 'approval:reject', moduleCode: 'APPROVALS', action: 'reject', description: 'Reject or return workflow requests' },
  { code: 'admin:users', moduleCode: 'SYSTEM_ADMIN', action: 'admin', description: 'Manage users and role assignments' },
  { code: 'admin:roles', moduleCode: 'SYSTEM_ADMIN', action: 'admin', description: 'Manage roles and permissions' },
  { code: 'admin:factories', moduleCode: 'SYSTEM_ADMIN', action: 'admin', description: 'Manage factories and company settings' },
  { code: 'admin:seasons', moduleCode: 'SYSTEM_ADMIN', action: 'admin', description: 'Manage crushing seasons' },
  { code: 'admin:audit', moduleCode: 'SYSTEM_ADMIN', action: 'view', description: 'View audit logs' },
  { code: 'reports:view', moduleCode: 'REPORTS', action: 'view', description: 'View operational & management reports' },
  { code: 'reports:export', moduleCode: 'REPORTS', action: 'export', description: 'Export reports to Excel/PDF' },
];

async function main() {
  console.log('Seeding Kapeeshwar Sugars & Chemicals Ltd. ERP development database...');

  // 1. Company
  const company = await prisma.company.upsert({
    where: { code: 'KSCL' },
    update: { address: 'Gat No. 142, Sugar Mill Campus, Post Jawala Bajar', taluka: 'Jawala Bajar', district: 'Parbhani' },
    create: {
      code: 'KSCL',
      name: 'Kapeeshwar Sugars & Chemicals Ltd.',
      nameMr: 'कपेश्वर शुगर्स अँड केमिकल्स लि.',
      legalName: 'Kapeeshwar Sugars & Chemicals Limited',
      factoryType: 'PRIVATE',
      gstin: '27AABCK1234F1Z5',
      pan: 'AABCK1234F',
      address: 'Gat No. 142, Sugar Mill Campus, Post Jawala Bajar',
      taluka: 'Jawala Bajar',
      district: 'Parbhani',
      state: 'Maharashtra',
      pincode: '415110',
      phone: '+91-2164-240100',
      email: 'erp@kapeeshwarsugars.example.in',
    },
  });

  // 2. Factories (Unit 1 Private Integrated Complex + Unit 2 Cooperative Unit)
  const factory1 = await prisma.factory.upsert({
    where: { code: 'UNIT-01' },
    update: { location: 'Jawala Bajar', district: 'Parbhani' },
    create: {
      companyId: company.id,
      code: 'UNIT-01',
      name: 'Unit 1 - Main Sugar, Co-Gen & Distillery Complex',
      nameMr: 'युनिट १ - मुख्य साखर, सह-वीज व डिस्टिलरी प्रकल्प',
      location: 'Jawala Bajar',
      district: 'Parbhani',
      crushingCapacityTcd: 5000,
      hasDistillery: true,
      hasCogen: true,
      isCooperative: false,
    },
  });

  const factory2 = await prisma.factory.upsert({
    where: { code: 'UNIT-02' },
    update: { location: 'Jawala Bajar', district: 'Parbhani' },
    create: {
      companyId: company.id,
      code: 'UNIT-02',
      name: 'Unit 2 - Sahakari Cane Division',
      nameMr: 'युनिट २ - सहकारी ऊस विभाग',
      location: 'Jawala Bajar',
      district: 'Parbhani',
      crushingCapacityTcd: 3500,
      hasDistillery: false,
      hasCogen: true,
      isCooperative: true,
    },
  });

  // 3. Crushing Seasons
  const season2526 = await prisma.crushingSeason.upsert({
    where: { factoryId_seasonCode: { factoryId: factory1.id, seasonCode: '2025-26' } },
    update: {},
    create: {
      factoryId: factory1.id,
      seasonCode: '2025-26',
      name: 'Crushing Season 2025-26',
      startDate: new Date('2025-11-01T00:00:00Z'),
      status: 'ACTIVE',
      isCurrent: true,
    },
  });

  await prisma.crushingSeason.upsert({
    where: { factoryId_seasonCode: { factoryId: factory1.id, seasonCode: '2024-25' } },
    update: {},
    create: {
      factoryId: factory1.id,
      seasonCode: '2024-25',
      name: 'Crushing Season 2024-25',
      startDate: new Date('2024-11-05T00:00:00Z'),
      endDate: new Date('2025-04-15T00:00:00Z'),
      status: 'CLOSED',
      isCurrent: false,
    },
  });

  await prisma.crushingSeason.upsert({
    where: { factoryId_seasonCode: { factoryId: factory2.id, seasonCode: '2025-26' } },
    update: {},
    create: {
      factoryId: factory2.id,
      seasonCode: '2025-26',
      name: 'Crushing Season 2025-26',
      startDate: new Date('2025-11-10T00:00:00Z'),
      status: 'ACTIVE',
      isCurrent: true,
    },
  });

  // 4. Financial Year
  await prisma.financialYear.upsert({
    where: { companyId_fyCode: { companyId: company.id, fyCode: '2025-26' } },
    update: {},
    create: {
      companyId: company.id,
      fyCode: '2025-26',
      startDate: new Date('2025-04-01T00:00:00Z'),
      endDate: new Date('2026-03-31T23:59:59Z'),
      status: 'OPEN',
      isCurrent: true,
    },
  });

  // 5. Departments
  const deptDefs = [
    { code: 'CANE', name: 'Cane & Agriculture', nameMr: 'ऊस व कृषी विभाग', moduleCode: 'CANE_FARMER' },
    { code: 'WB', name: 'Weighbridge & Gate', nameMr: 'काटा व गेट विभाग', moduleCode: 'WEIGHBRIDGE' },
    { code: 'PROD', name: 'Sugar Production', nameMr: 'साखर उत्पादन विभाग', moduleCode: 'PRODUCTION' },
    { code: 'FIN', name: 'Finance & Accounts', nameMr: 'वित्त व लेखा विभाग', moduleCode: 'FINANCE' },
    { code: 'IT', name: 'IT & System Admin', nameMr: 'माहिती तंत्रज्ञान विभाग', moduleCode: 'SYSTEM_ADMIN' },
  ];
  for (const d of deptDefs) {
    await prisma.department.upsert({
      where: { factoryId_code: { factoryId: factory1.id, code: d.code } },
      update: {},
      create: { factoryId: factory1.id, ...d },
    });
  }

  // 6. Permissions
  const permMap = new Map<string, string>();
  for (const p of PERMISSIONS) {
    const perm = await prisma.permission.upsert({
      where: { code: p.code },
      update: { description: p.description },
      create: p,
    });
    permMap.set(p.code, perm.id);
  }

  // 7. Roles — Strict Level-Based Access from Chairman to End Operator
  const roleDefs = [
    {
      code: 'CHAIRMAN',
      name: 'Chairman',
      nameMr: 'अध्यक्ष',
      description: 'Top Authority — full unrestricted access across all 30 ERP modules, approvals, finance, and administration',
      isSystemRole: true,
      isFinancialApprover: true,
      isTechnicalAdmin: true,
      perms: PERMISSIONS.map((p) => p.code),
    },
    {
      code: 'MANAGING_DIRECTOR',
      name: 'Managing Director',
      nameMr: 'व्यवस्थापकीय संचालक',
      description: 'Executive head across all factory operations, finance, approvals, and reporting',
      isSystemRole: true,
      isFinancialApprover: true,
      isTechnicalAdmin: false,
      perms: [
        'dashboard:view', 'farmer:view', 'farmer:create', 'farmer:edit', 'farmer:approve',
        'agri:view', 'procurement:view', 'weighbridge:operate', 'billing:view', 'harvesting:view',
        'production:view', 'lab:view', 'boiler:view', 'cogen:view', 'distillery:view', 'godown:view',
        'sales:view', 'purchase:view', 'stores:view', 'maintenance:view', 'finance:view', 'hr:view',
        'cooperative:view', 'fleet:view', 'safety:view', 'compliance:view', 'admin_docs:view',
        'approval:view', 'approval:approve', 'approval:reject', 'reports:view', 'reports:export', 'admin:audit',
      ],
    },
    {
      code: 'CANE_MANAGER',
      name: 'Cane Manager',
      nameMr: 'ऊस व्यवस्थापक',
      description: 'Department Head: Approves farmer registrations, cane procurement, weighbridge & cane billing',
      isSystemRole: false,
      isFinancialApprover: false,
      isTechnicalAdmin: false,
      perms: ['dashboard:view', 'farmer:view', 'farmer:create', 'farmer:edit', 'farmer:approve', 'agri:view', 'procurement:view', 'weighbridge:operate', 'billing:view', 'harvesting:view', 'approval:view', 'approval:approve', 'approval:reject', 'reports:view'],
    },
    {
      code: 'CANE_OFFICER',
      name: 'Cane Officer',
      nameMr: 'ऊस अधिकारी',
      description: 'Field Officer: Registers farmers, land plots & field visits (approved by Cane Manager)',
      isSystemRole: false,
      isFinancialApprover: false,
      isTechnicalAdmin: false,
      perms: ['farmer:view', 'farmer:create', 'farmer:edit', 'agri:view', 'procurement:view', 'harvesting:view'],
    },
    {
      code: 'PRODUCTION_MANAGER',
      name: 'Production Manager',
      nameMr: 'उत्पादन व्यवस्थापक',
      description: 'Department Head: Sugar production, lab QC, boiler, co-gen, distillery, godown & maintenance',
      isSystemRole: false,
      isFinancialApprover: false,
      isTechnicalAdmin: false,
      perms: ['dashboard:view', 'production:view', 'lab:view', 'boiler:view', 'cogen:view', 'distillery:view', 'godown:view', 'maintenance:view', 'safety:view', 'reports:view'],
    },
    {
      code: 'CFO',
      name: 'Chief Financial Officer',
      nameMr: 'मुख्य वित्त अधिकारी',
      description: 'Finance Head: GL, cane billing, sales, purchase, payroll finance & approvals',
      isSystemRole: false,
      isFinancialApprover: true,
      isTechnicalAdmin: false,
      perms: ['dashboard:view', 'finance:view', 'billing:view', 'sales:view', 'purchase:view', 'hr:view', 'approval:view', 'approval:approve', 'approval:reject', 'reports:view', 'reports:export'],
    },
    {
      code: 'WEIGHBRIDGE_OPERATOR',
      name: 'Weighbridge Operator',
      nameMr: 'काटा ऑपरेटर',
      description: 'End Operator: Weighbridge & gate entry + Farmer lookup only',
      isSystemRole: false,
      isFinancialApprover: false,
      isTechnicalAdmin: false,
      perms: ['weighbridge:operate', 'farmer:view'],
    },
    {
      code: 'SYSTEM_ADMIN',
      name: 'System Administrator',
      nameMr: 'प्रणाली प्रशासक',
      description: 'Technical system administration (non-financial)',
      isSystemRole: true,
      isFinancialApprover: false,
      isTechnicalAdmin: true,
      perms: ['admin:users', 'admin:roles', 'admin:factories', 'admin:seasons', 'admin:audit', 'approval:view'],
    },
  ];

  const roleMap = new Map<string, string>();
  for (const r of roleDefs) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: {},
      create: {
        code: r.code,
        name: r.name,
        nameMr: r.nameMr,
        description: r.description,
        isSystemRole: r.isSystemRole,
        isFinancialApprover: r.isFinancialApprover,
        isTechnicalAdmin: r.isTechnicalAdmin,
      },
    });
    roleMap.set(r.code, role.id);

    for (const pCode of r.perms) {
      const pid = permMap.get(pCode);
      if (pid) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: pid } },
          update: {},
          create: { roleId: role.id, permissionId: pid },
        });
      }
    }
  }

  // 8. Development Users (Password: Password@123)
  const passwordHash = await bcrypt.hash('Password@123', 10);

  const userDefs = [
    {
      employeeCode: 'EMP-0000',
      username: 'chairman',
      email: 'chairman@kapeeshwarsugars.example.in',
      fullName: 'Atish Jayprakash Salunke',
      fullNameMr: 'आतिष जयप्रकाश साळुंखे',
      isSystemAdmin: false,
      roleCode: 'CHAIRMAN',
      factoryId: factory1.id,
    },
    {
      employeeCode: 'EMP-0001',
      username: 'admin',
      email: 'admin@kapeeshwarsugars.example.in',
      fullName: 'Rajesh Kulkarni (Dev Admin)',
      fullNameMr: 'राजेश कुलकर्णी',
      isSystemAdmin: true,
      roleCode: 'SYSTEM_ADMIN',
      factoryId: factory1.id,
    },
    {
      employeeCode: 'EMP-0002',
      username: 'md',
      email: 'md@kapeeshwarsugars.example.in',
      fullName: 'Vikramaditya Deshmukh (Dev MD)',
      fullNameMr: 'विक्रमादित्य देशमुख',
      isSystemAdmin: false,
      roleCode: 'MANAGING_DIRECTOR',
      factoryId: factory1.id,
    },
    {
      employeeCode: 'EMP-0003',
      username: 'cane.mgr',
      email: 'cane@kapeeshwarsugars.example.in',
      fullName: 'Santosh Patil (Dev Cane Mgr)',
      fullNameMr: 'संतोष पाटील',
      isSystemAdmin: false,
      roleCode: 'CANE_MANAGER',
      factoryId: factory1.id,
    },
    {
      employeeCode: 'EMP-0004',
      username: 'cfo',
      email: 'cfo@kapeeshwarsugars.example.in',
      fullName: 'Anjali Joshi (Dev CFO)',
      fullNameMr: 'अंजली जोशी',
      isSystemAdmin: false,
      roleCode: 'CFO',
      factoryId: factory1.id,
    },
    {
      employeeCode: 'EMP-0005',
      username: 'wb.op',
      email: 'wb@kapeeshwarsugars.example.in',
      fullName: 'Mahesh Shinde (Dev WB Operator)',
      fullNameMr: 'महेश शिंदे',
      isSystemAdmin: false,
      roleCode: 'WEIGHBRIDGE_OPERATOR',
      factoryId: factory1.id,
    },
    {
      employeeCode: 'EMP-0006',
      username: 'prod.mgr',
      email: 'prod@kapeeshwarsugars.example.in',
      fullName: 'Suhas More (Production Mgr)',
      fullNameMr: 'सुहास मोरे',
      isSystemAdmin: false,
      roleCode: 'PRODUCTION_MANAGER',
      factoryId: factory1.id,
    },
    {
      employeeCode: 'EMP-0007',
      username: 'cane.off',
      email: 'cane.off@kapeeshwarsugars.example.in',
      fullName: 'Ganesh Deshmukh (Cane Officer)',
      fullNameMr: 'गणेश देशमुख',
      isSystemAdmin: false,
      roleCode: 'CANE_OFFICER',
      factoryId: factory1.id,
    },
  ];

  const createdUsers: Record<string, string> = {};
  for (const u of userDefs) {
    const user = await prisma.user.upsert({
      where: { username: u.username },
      update: { fullName: u.fullName, fullNameMr: u.fullNameMr },
      create: {
        employeeCode: u.employeeCode,
        username: u.username,
        email: u.email,
        fullName: u.fullName,
        fullNameMr: u.fullNameMr,
        passwordHash,
        isSystemAdmin: u.isSystemAdmin,
        defaultFactoryId: u.factoryId,
        preferredLanguage: 'en',
      },
    });
    createdUsers[u.username] = user.id;

    const roleId = roleMap.get(u.roleCode);
    if (roleId) {
      const scopedFactoryId =
        u.roleCode === 'CHAIRMAN' || u.roleCode === 'MANAGING_DIRECTOR' || u.roleCode === 'SYSTEM_ADMIN'
          ? null
          : u.factoryId;
      const existing = await prisma.userRole.findFirst({
        where: { userId: user.id, roleId, factoryId: scopedFactoryId },
      });
      if (!existing) {
        await prisma.userRole.create({
          data: { userId: user.id, roleId, factoryId: scopedFactoryId, assignedBy: 'SEED' },
        });
      }
    }
  }

  // 9. Workflow Definitions
  const wfFarmer = await prisma.workflowDefinition.upsert({
    where: { code: 'FARMER_REGISTRATION' },
    update: {},
    create: {
      code: 'FARMER_REGISTRATION',
      name: 'Farmer Registration Approval',
      nameMr: 'शेतकरी नोंदणी मान्यता',
      moduleCode: 'CANE_FARMER',
      entityType: 'FARMER',
      steps: {
        create: [
          {
            stepOrder: 1,
            name: 'Cane Manager Verification & Approval',
            approverRoleCode: 'CANE_MANAGER',
            allowSelfApproval: true,
            escalationHours: 24,
          },
        ],
      },
    },
  });

  await prisma.workflowStep.updateMany({
    where: { workflowId: wfFarmer.id, stepOrder: 1 },
    data: { allowSelfApproval: true },
  });

  await prisma.workflowDefinition.upsert({
    where: { code: 'FARMER_PAYMENT_BATCH' },
    update: {},
    create: {
      code: 'FARMER_PAYMENT_BATCH',
      name: 'Farmer Cane Payment Batch Approval',
      nameMr: 'शेतकरी ऊस बिल पेमेंट मान्यता',
      moduleCode: 'CANE_BILLING',
      entityType: 'PAYMENT_BATCH',
      steps: {
        create: [
          {
            stepOrder: 1,
            name: 'CFO Financial Verification',
            approverRoleCode: 'CFO',
            allowSelfApproval: false,
            escalationHours: 24,
          },
          {
            stepOrder: 2,
            name: 'Managing Director Final Authorisation',
            approverRoleCode: 'MANAGING_DIRECTOR',
            minAmount: 100000,
            allowSelfApproval: false,
            escalationHours: 48,
          },
        ],
      },
    },
  });

  // 10. Sample Clearly-Labeled Development Seed Farmers & Pending Approval
  const existingFarmerCount = await prisma.farmer.count();
  if (existingFarmerCount === 0) {
    const f1 = await prisma.farmer.create({
      data: {
        factoryId: factory1.id,
        seasonId: season2526.id,
        farmerCode: 'FRM-2526-0001',
        fullName: 'Baburao Tukaram Chavan [DEV SEED]',
        fullNameMr: 'बाबुराव तुकाराम चव्हाण [नमुना]',
        fatherOrSpouseName: 'Tukaram Chavan',
        mobile: '9822000001',
        aadhaarLast4: '4321',
        village: 'Kopargaon Haveli',
        taluka: 'Karad',
        district: 'Satara',
        bankName: 'Bank of Maharashtra',
        branchName: 'Karad Main',
        accountNumber: '60123456789',
        ifscCode: 'MAHB0000123',
        landAreaAcres: 6.5,
        cultivatedAcres: 5.0,
        caneVariety: 'CO-86032',
        isMember: false,
        kycStatus: 'VERIFIED',
        status: 'ACTIVE',
        createdById: createdUsers['cane.mgr'],
        approvedById: createdUsers['md'],
      },
    });

    const f2 = await prisma.farmer.create({
      data: {
        factoryId: factory1.id,
        seasonId: season2526.id,
        farmerCode: 'FRM-2526-0002',
        fullName: 'Dattatray Maruti Pawar [DEV SEED]',
        fullNameMr: 'दत्तात्रय मारुती पवार [नमुना]',
        fatherOrSpouseName: 'Maruti Pawar',
        mobile: '9822000002',
        aadhaarLast4: '8765',
        village: 'Umbraj',
        taluka: 'Karad',
        district: 'Satara',
        bankName: 'Satara District Central Co-op Bank',
        branchName: 'Umbraj',
        accountNumber: '004512349876',
        ifscCode: 'SDCB0000045',
        landAreaAcres: 4.0,
        cultivatedAcres: 3.5,
        caneVariety: 'CO-M-0265',
        isMember: false,
        kycStatus: 'PENDING',
        status: 'PENDING_APPROVAL',
        createdById: createdUsers['wb.op'],
      },
    });

    await prisma.approvalRequest.create({
      data: {
        workflowId: wfFarmer.id,
        factoryId: factory1.id,
        seasonId: season2526.id,
        entityType: 'FARMER',
        entityId: f2.id,
        documentNumber: f2.farmerCode,
        title: `Approve Farmer Registration: ${f2.fullName}`,
        summary: 'Village: Umbraj | Cultivated: 3.5 Acres | Variety: CO-M-0265 (Dev Seed Record)',
        requestedById: createdUsers['wb.op']!,
        currentStepOrder: 1,
        status: 'PENDING',
        actions: {
          create: {
            stepOrder: 0,
            action: 'SUBMIT',
            actorId: createdUsers['wb.op']!,
            comments: 'Submitted during development seed setup.',
          },
        },
      },
    });

    await prisma.notification.create({
      data: {
        userId: createdUsers['cane.mgr']!,
        factoryId: factory1.id,
        title: 'Pending Farmer Approval',
        titleMr: 'प्रलंबित शेतकरी नोंदणी मान्यता',
        message: `Farmer ${f2.farmerCode} (${f2.fullName}) is awaiting your verification.`,
        messageMr: `शेतकरी ${f2.farmerCode} नोंदणी मान्यतेसाठी प्रलंबित आहे.`,
        category: 'APPROVAL',
        linkPath: '/approvals',
      },
    });

    await prisma.auditLog.create({
      data: {
        factoryId: factory1.id,
        seasonId: season2526.id,
        userId: createdUsers['admin'],
        username: 'admin',
        action: 'SEED_INIT',
        moduleCode: 'SYSTEM_ADMIN',
        entityType: 'SYSTEM',
        entityId: f1.id,
        documentNumber: 'SEED-001',
        newValues: JSON.stringify({ note: 'Development seed initialized for KSCL ERP' }),
      },
    });
  }

  // 11. Phase 2-6 Baseline Development Seed Data
  const coaEntries = [
    { accountCode: '1210', name: 'Customer Accounts Receivable', accountType: 'ASSET' },
    { accountCode: '1310', name: 'Stores & Spares Inventory', accountType: 'ASSET' },
    { accountCode: '1410', name: 'GST Input Tax Credit', accountType: 'ASSET' },
    { accountCode: '2010', name: 'Farmer Cane Payable Ledger', accountType: 'LIABILITY' },
    { accountCode: '2020', name: 'Vendor Accounts Payable', accountType: 'LIABILITY' },
    { accountCode: '2120', name: 'H&T Contractor Recovery Payable', accountType: 'LIABILITY' },
    { accountCode: '2210', name: 'Output GST Liability', accountType: 'LIABILITY' },
    { accountCode: '2300', name: 'Salary Payable', accountType: 'LIABILITY' },
    { accountCode: '2310', name: 'Provident Fund Payable', accountType: 'LIABILITY' },
    { accountCode: '2320', name: 'Professional Tax Payable', accountType: 'LIABILITY' },
    { accountCode: '4010', name: 'Sugar & By-Product Sales Revenue', accountType: 'REVENUE' },
    { accountCode: '5010', name: 'Sugarcane Purchase Expense', accountType: 'EXPENSE' },
    { accountCode: '5110', name: 'Salaries & Wages Expense', accountType: 'EXPENSE' },
  ];
  for (const acc of coaEntries) {
    await prisma.chartOfAccount.upsert({
      where: { accountCode: acc.accountCode },
      update: {},
      create: acc,
    });
  }

  const frpCount = await prisma.frpRule.count({ where: { factoryId: factory1.id } });
  if (frpCount === 0) {
    await prisma.frpRule.create({
      data: {
        factoryId: factory1.id,
        seasonId: season2526.id,
        ruleName: 'FRP 2025-26 Base @ 10.25% Recovery [DEV SEED]',
        effectiveFrom: new Date('2025-11-01T00:00:00Z'),
        baseRecoveryPct: 10.25,
        baseRatePerMt: 3400,
        premiumPerPctMt: 332,
        transportDedPerMt: 180,
        harvestDedPerMt: 220,
        status: 'ACTIVE',
        approvedById: createdUsers['md'],
      },
    });
  }

  const vehicleTypes = [
    { vehicleType: 'BULLOCK_CART', label: 'Bullock Cart (बैलगाडी)', transportRatePerMt: 120, harvestRatePerMt: 220 },
    { vehicleType: 'TRACTOR_TROLLEY', label: 'Tractor Trolley (ट्रॅक्टर ट्रॉली)', transportRatePerMt: 180, harvestRatePerMt: 220 },
    { vehicleType: 'TRUCK', label: 'Truck (ट्रक)', transportRatePerMt: 240, harvestRatePerMt: 220 },
    { vehicleType: 'SELF_FARMER', label: 'Farmer Self-Transport (स्वतःची वाहतूक)', transportRatePerMt: 0, harvestRatePerMt: 0 },
  ];
  for (const vt of vehicleTypes) {
    await prisma.vehicleRate.upsert({
      where: { factoryId_seasonId_vehicleType: { factoryId: factory1.id, seasonId: season2526.id, vehicleType: vt.vehicleType } },
      update: {},
      create: { factoryId: factory1.id, seasonId: season2526.id, ...vt },
    });
  }

  await prisma.contractor.upsert({
    where: { factoryId_contractorCode: { factoryId: factory1.id, contractorCode: 'HT-001' } },
    update: {},
    create: {
      factoryId: factory1.id,
      contractorCode: 'HT-001',
      name: 'Shree Ganesh Harvesting & Transport [DEV SEED]',
      type: 'BOTH',
      mobile: '9822112233',
      vehicleNumber: 'MH-11-AB-4521',
      gangSize: 18,
      ratePerMt: 400,
    },
  });

  await prisma.vendor.upsert({
    where: { factoryId_vendorCode: { factoryId: factory1.id, vendorCode: 'VND-001' } },
    update: {},
    create: {
      factoryId: factory1.id,
      vendorCode: 'VND-001',
      name: 'Maharashtra Industrial Bearings & Spares [DEV SEED]',
      gstin: '27AAACM1234A1Z1',
      mobile: '9822334455',
      category: 'SPARES',
    },
  });

  await prisma.storeItem.upsert({
    where: { factoryId_itemCode: { factoryId: factory1.id, itemCode: 'ITM-001' } },
    update: {},
    create: {
      factoryId: factory1.id,
      itemCode: 'ITM-001',
      name: 'Mill Roller Bearing SKF-22224 [DEV SEED]',
      category: 'MECHANICAL_SPARES',
      unit: 'NOS',
      currentStock: 12,
      reorderLevel: 4,
      avgRate: 14500,
      binLocation: 'RACK-M-04',
    },
  });

  await prisma.customer.upsert({
    where: { factoryId_customerCode: { factoryId: factory1.id, customerCode: 'CUST-001' } },
    update: {},
    create: {
      factoryId: factory1.id,
      customerCode: 'CUST-001',
      name: 'Pune Agro Sugar Traders Pvt. Ltd. [DEV SEED]',
      gstin: '27AABCP9876K1Z2',
      mobile: '9822445566',
      city: 'Pune',
    },
  });

  await prisma.employee.upsert({
    where: { factoryId_employeeCode: { factoryId: factory1.id, employeeCode: 'EMP-101' } },
    update: {},
    create: {
      factoryId: factory1.id,
      employeeCode: 'EMP-101',
      fullName: 'Prakash Jadhav (Chief Chemist) [DEV SEED]',
      department: 'LABORATORY',
      designation: 'Chief Chemist',
      employmentType: 'PERMANENT',
      basicSalary: 48000,
      hra: 12000,
      pfApplicable: true,
    },
  });

  await prisma.coopMember.upsert({
    where: { factoryId_memberNumber: { factoryId: factory2.id, memberNumber: 'MEM-2001' } },
    update: {},
    create: {
      factoryId: factory2.id,
      memberNumber: 'MEM-2001',
      fullName: 'Rajaram Patil [DEV SEED]',
      village: 'Walwa',
      shareClass: 'CLASS_A',
      sharesHeld: 5,
      shareCapital: 5000,
    },
  });

  await prisma.fleetVehicle.upsert({
    where: { factoryId_vehicleNumber: { factoryId: factory1.id, vehicleNumber: 'MH-11-KS-0001' } },
    update: {},
    create: {
      factoryId: factory1.id,
      vehicleNumber: 'MH-11-KS-0001',
      category: 'TRACTOR',
      driverName: 'Suresh More [DEV SEED]',
      insuranceExp: new Date('2026-12-31T00:00:00Z'),
      fitnessExp: new Date('2026-10-15T00:00:00Z'),
      fuelLitres: 420,
    },
  });

  // Multi-day [DEV SEED] Crushing Runs & Weighments for executive trend visualization
  const crushCount = await prisma.crushingRun.count({ where: { factoryId: factory1.id } });
  if (crushCount === 0 && createdUsers['prod.mgr']) {
    const farmer = await prisma.farmer.findFirst({ where: { factoryId: factory1.id } });
    const now = Date.now();
    const days = [6, 5, 4, 3, 2, 1, 0];
    const crushedSeries = [4200, 4450, 4380, 4620, 4790, 4850, 4920];
    const recoverySeries = [10.65, 10.82, 10.75, 11.05, 11.18, 11.24, 11.35];

    for (let i = 0; i < days.length; i++) {
      const d = new Date(now - days[i]! * 86_400_000);
      const caneMt = crushedSeries[i]!;
      const rec = recoverySeries[i]!;
      const sugarQtl = Number(((caneMt * rec) / 10).toFixed(1));
      const runNo = `CR-SEED-${String(i + 1).padStart(3, '0')}`;

      await prisma.crushingRun.create({
        data: {
          factoryId: factory1.id,
          seasonId: season2526.id,
          runNumber: runNo,
          shift: 'A',
          runDate: d,
          caneCrushedMt: caneMt,
          sugarProducedQtl: sugarQtl,
          recoveryPct: rec,
          molassesMt: Number((caneMt * 0.042).toFixed(1)),
          bagasseMt: Number((caneMt * 0.28).toFixed(1)),
          downtimeMinutes: i === 2 ? 35 : 0,
          sugarGrade: 'M-30',
          createdById: createdUsers['prod.mgr']!,
        },
      });

      if (farmer) {
        await prisma.weighbridgeTransaction.create({
          data: {
            factoryId: factory1.id,
            seasonId: season2526.id,
            slipNumber: `WB-SEED-${String(i + 1).padStart(3, '0')}`,
            farmerId: farmer.id,
            vehicleNumber: `MH-11-AB-${1010 + i}`,
            entrySource: 'HARDWARE_SIMULATED',
            grossWeightMt: Number((caneMt * 1.02 + 80).toFixed(2)),
            tareWeightMt: 80,
            netWeightMt: Number((caneMt * 1.02).toFixed(2)),
            acceptedWeightMt: Number((caneMt * 1.02).toFixed(2)),
            status: i < 5 ? 'BILLED' : 'ACCEPTED',
            operatorId: createdUsers['wb.op'] ?? createdUsers['cane.mgr']!,
            weighedAt: d,
          },
        });
      }
    }

    await prisma.finishedGoodsLot.create({
      data: {
        factoryId: factory1.id,
        seasonId: season2526.id,
        lotNumber: 'LOT-SEED-M30-01',
        godownName: 'Godown-A',
        sugarGrade: 'M-30',
        unit: 'QTL',
        producedQty: 18500,
        dispatchedQty: 4200,
        availableQty: 14300,
        valuationRate: 3650,
      },
    });

    await prisma.maintenanceWorkOrder.create({
      data: {
        factoryId: factory1.id,
        woNumber: 'WO-SEED-001',
        discipline: 'MECHANICAL',
        equipmentName: 'Mill No. 2 Hydraulic Roller Bearing [DEV SEED]',
        woType: 'PREVENTIVE',
        priority: 'HIGH',
        description: 'Scheduled lubrication & bearing clearance inspection',
        costEstimate: 18500,
        status: 'OPEN',
        assignedTo: 'Mechanical Team',
      },
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
