import { redirect } from 'next/navigation';

export default function LegacyWorkflowRoute() {
  redirect('/settings/workflow');
}
