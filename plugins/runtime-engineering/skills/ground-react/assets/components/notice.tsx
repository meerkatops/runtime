import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

import { readNotice } from "../lib/data/notice";

export async function Notice(): Promise<ReactNode> {
  const notice = await readNotice();
  return <Typography>{notice.text}</Typography>;
}
