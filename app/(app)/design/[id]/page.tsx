'use client';

import { useParams } from 'next/navigation';
import Editor from '@/components/design/Editor';

export default function DesignEditorPage() {
  const { id } = useParams<{ id: string }>();
  return <Editor id={String(id)} />;
}
