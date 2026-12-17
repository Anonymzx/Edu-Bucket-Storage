import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Halaman tidak ditemukan"
      description="Alamat yang Anda buka tidak tersedia. Kembali ke dashboard untuk melanjutkan pengelolaan dokumen."
      action={
        <Link to="/" className="btn-primary">
          Kembali ke Dashboard
        </Link>
      }
    />
  );
}
