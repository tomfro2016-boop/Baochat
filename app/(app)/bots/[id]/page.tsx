'use client';

import { useParams } from 'next/navigation';
import BotChat from '@/components/bots/BotChat';

export default function BotPage() {
  const { id } = useParams<{ id: string }>();
  return <BotChat id={id} />;
}
