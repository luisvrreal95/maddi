import { z } from "zod/v4";

export const Role = z.enum(["owner", "business"]);

export const Account = z.object({
  userId: z.string(),
  fullName: z.string(),
  companyName: z.string().nullable(),
  // null until the person chooses how they use Maddi.
  role: Role.nullable(),
  // Maddi's own team: they manage the marketplace from the website and take no owner or business role.
  isAdmin: z.boolean(),
});
