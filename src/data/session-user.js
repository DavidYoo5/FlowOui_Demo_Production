// The signed-in client's name, from their profile (data/client-data.js).
import { firstName } from "@/lib/format";

// { full_name } → "Alice", for greetings.
export const getFirstName = (profile) => firstName(profile?.full_name);
