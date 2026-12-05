import type { Metadata } from 'next';
import './styles.css';
import './role-workspaces.css';
export const metadata: Metadata = { title: 'RouteSphere | Operations', description: 'Fleet and shipment operations workspace' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
