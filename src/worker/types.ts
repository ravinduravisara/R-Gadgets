export interface WorkerEnv extends Cloudflare.Env {
  SESSION_SECRET?: string;
  TURNSTILE_SECRET_KEY?: string;
}

export interface AdminSessionUser {
  id: number;
  email: string;
  name: string;
  role: 'owner' | 'staff';
}

export interface CustomerSessionUser {
  id: number;
  email: string;
  name: string;
  phone: string;
  default_address: string;
  default_district: string;
}

export interface AppEnv {
  Bindings: WorkerEnv;
  Variables: {
    adminUser?: AdminSessionUser;
    customerUser?: CustomerSessionUser;
  };
}
