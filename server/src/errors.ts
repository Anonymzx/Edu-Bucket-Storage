export class AppError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'APP_ERROR') {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

export const badRequest = (message: string) => new AppError(400, message, 'BAD_REQUEST');
export const unauthorized = (message = 'Sesi tidak valid. Silakan masuk kembali.') =>
  new AppError(401, message, 'UNAUTHORIZED');
export const forbidden = (message = 'Anda tidak memiliki akses ke tindakan ini.') =>
  new AppError(403, message, 'FORBIDDEN');
export const notFound = (message = 'Data tidak ditemukan.') => new AppError(404, message, 'NOT_FOUND');
export const conflict = (message: string) => new AppError(409, message, 'CONFLICT');
