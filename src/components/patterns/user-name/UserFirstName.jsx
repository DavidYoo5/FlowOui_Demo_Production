"use client";

import { useClientData } from "@/data/client-data";
import { getFirstName } from "@/data/session-user";

// The signed-in client's first name, for server-rendered text like a page title:
// <PageHeader title={<>Welcome back, <UserFirstName /></>} />
// Fills in once the client's profile has loaded (data/client-data.js).
export function UserFirstName() {
    const data = useClientData();
    return data ? getFirstName(data.profile) : null;
}
