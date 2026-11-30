import { linkBase } from "./registration-email";

/** The admin list of problem owners, for team pings. Admin login required to open it. */
export const OWNER_ADMIN_PATH = "/admin/hackathon/owners";

export const ownerAdminUrl = () => `${linkBase()}${OWNER_ADMIN_PATH}`;
