import { z } from 'zod';

export const createFarmerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  fullNameMr: z.string().trim().max(150).optional(),
  fatherOrSpouseName: z.string().trim().max(150).optional(),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter valid 10-digit Indian mobile number'),
  aadhaarLast4: z.string().trim().regex(/^\d{4}$/, 'Enter last 4 digits of Aadhaar').optional().or(z.literal('')),
  village: z.string().trim().min(2, 'Village is required').max(100),
  taluka: z.string().trim().min(2, 'Taluka is required').max(100),
  district: z.string().trim().min(2, 'District is required').max(100),
  bankName: z.string().trim().max(120).optional(),
  branchName: z.string().trim().max(120).optional(),
  accountNumber: z.string().trim().max(30).optional(),
  ifscCode: z.string().trim().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC format').optional().or(z.literal('')),
  landAreaAcres: z.coerce.number().min(0).max(5000).default(0),
  cultivatedAcres: z.coerce.number().min(0).max(5000).default(0),
  caneVariety: z.string().trim().max(50).optional(),
  isMember: z.boolean().default(false),
});
