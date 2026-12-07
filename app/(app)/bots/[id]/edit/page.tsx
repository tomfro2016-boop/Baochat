'use client';

import { useParams } from 'next/navigation';
import BotEditor from '@/components/bots/BotEditor';

export default function EditBotPage() {
  const { id } = useParams<{ id: string }>();
  return <BotEditor id={id} />;
}
