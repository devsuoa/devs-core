import { Navigate } from "react-router-dom";

/** Printed QR codes point here. Stays on whichever site served it (dev or live). */
export default function QRCode() {
  return <Navigate to="/join" replace />;
}
