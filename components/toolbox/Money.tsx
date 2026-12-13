'use client';

import { useState } from 'react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { num, fmt, Row, In } from './kit';
import Finance from './Finance';

function Deals() {
  const { tr } = useApp();
  const [p, setP] = useState('500000');
  const [d, setD] = useState('20');
  const [vat, setVat] = useState('8');
  const [tip, setTip] = useState('10');
  const price = num(p), after = price * (1 - num(d) / 100), withVat = after * (1 + num(vat) / 100);
  return (
    <Section title={tr('Giảm giá, VAT và tiền tip', 'Discount, VAT and tip')}>
      <div className="grid gap-3 sm:grid-cols-4">
        <In label={tr('Giá gốc', 'Price')} value={p} onChange={setP} />
        <In label={tr('Giảm', 'Discount')} value={d} onChange={setD} suffix="%" />
        <In label="VAT" value={vat} onChange={setVat} suffix="%" />
        <In label="Tip" value={tip} onChange={setTip} suffix="%" />
      </div>
      <div className="mt-3">
        <Row label={tr('Sau giảm giá', 'After discount')} value={fmt(after)} />
        <Row label={tr('Tiết kiệm', 'You save')} value={fmt(price - after)} />
        <Row label={tr('Sau VAT', 'After VAT')} value={fmt(withVat)} />
        <Row label={tr('Cộng tip', 'Plus tip')} value={fmt(withVat * (1 + num(tip) / 100))} />
      </div>
    </Section>
  );
}

export default function Money() {
  return (
    <>
      <Finance />
      <Deals />
    </>
  );
}
