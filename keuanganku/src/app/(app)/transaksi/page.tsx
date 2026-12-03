import { Suspense } from 'react';
import { TransactionsView } from './transactions-view';

export default function TransaksiPage() {
  return <Suspense><TransactionsView /></Suspense>;
}
