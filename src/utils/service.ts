import { auth } from '@/lib/firebase';
import { apiFetch } from '@/lib/api';
import { createUserWithEmailAndPassword, deleteUser, User as FirebaseUser } from 'firebase/auth';

export type Attachment = { type: string; url: string };

export type Tag = { name: string; ID: string } | string;

export type OpeningHourItem = {
  dayOfWeek: string; // e.g. "monday"
  openingHour: string; // "08:00"
  closingHour: string; // "18:00"
  isWorkingDay?: boolean;
};

export type ExperiencePayload = {
  name: string;
  description?: string;
  details?: string;
  eventStart?: string;
  eventEnd?: string;
  email?: string;
  cnpj?: string;
  categoryId?: string;
  ownerId?: string;
  createdAt?: string;
  phone?: string;
  address?: {
    street?: string;
    number?: number;
    zipCode?: string;
  };
  attachments?: Attachment[];
  openingHours?: OpeningHourItem[];
  socialNetworks?: Record<string, string>;
  tags?: Tag[];
};

export type ExperienceRoute = {
  id: number;
  // ID da experiência; a API usa para ligar o item da rota à experiência (senão, usa o nome).
  experienceId?: string;
  name: string;
  order: number;
};

export type RoutePayload = {
  name: string;
  isLoop: boolean;
  openingHours?: OpeningHourItem[];
  experienceList?: ExperienceRoute[];
  // URL pública da imagem de capa (gravada no Garage via POST /upload).
  coverImage?: string;
};

export type UserPayload = {
  email: string;
  password: string;
  displayName?: string;
  cpf?: string;
  phone?: string;
};

export type UserData = {
  email: string;
  displayName?: string;
  cpf?: string;
  phone?: string;
  isAdmin?: boolean;
};

export type RegisterAccountResult = {
  userId: string;
  error?: string;
};

export type RegisterExperienceResult = {
  experienceId: string;
  error?: string;
};

export type Category = { id: string; name: string };

// `experienceCategories` contém os IDs das categorias em que a tag aparece.
export type TagOption = { id: string; name: string; experienceCategories: string[] };

// Perfil do usuário logado (GET /me). O usuário é criado pela API no primeiro acesso.
type MeResponse = {
  uid: string;
  name?: string;
  email?: string;
  cpf?: string;
  phone?: string;
  isAdmin: boolean;
};

export async function saveMyProfile(profile: Omit<UserData, 'isAdmin'>): Promise<void> {
  await apiFetch('/me', {
    method: 'PUT',
    body: {
      name: profile.displayName,
      email: profile.email,
      cpf: profile.cpf,
      phone: profile.phone,
    },
  });
}

export async function registerUser(user: UserPayload): Promise<RegisterAccountResult> {
  if (!user?.email || !user?.password) {
    return { userId: '', error: 'Email e senha são obrigatórios' };
  }

  let createdUser: FirebaseUser | null = null;
  try {
    // 1) criar usuário no Auth
    const userCredential = await createUserWithEmailAndPassword(auth, user.email, user.password);
    createdUser = userCredential.user;

    // 2) gravar os dados do usuário na API
    try {
      await saveMyProfile(user);
    } catch (profileErr) {
      console.warn('Failed to save user profile:', profileErr);
    }

    return { userId: createdUser.uid };
  } catch (err) {
    console.error('registerUser error:', err);
    if (createdUser) {
      try {
        // deleteUser requer que o usuário esteja autenticado; quando criamos com createUserWithEmailAndPassword
        // o novo usuário é automaticamente autenticado no client, então podemos apagá-lo.
        await deleteUser(createdUser);
      } catch (delErr) {
        console.warn('Rollback: failed to delete user after experience creation error', delErr);
      }
    }
    const errorMessage = err instanceof Error ? err.message : String(err);
    return { userId: '', error: errorMessage };
  }
}

// A API grava a experiência no nome do usuário logado (admins podem informar outro dono).
export async function createExperienceOnly(experience: ExperiencePayload, ownerId: string) {
  const created = await apiFetch<Experience>('/manage/experiences', {
    method: 'POST',
    body: { ...experience, ownerId },
  });
  return created.id;
}

export async function createRouteOnly(route: RoutePayload, ownerId: string) {
  const created = await apiFetch<Route>('/manage/routes', {
    method: 'POST',
    body: { ...route, ownerId },
  });
  return created.id;
}

// Envia o arquivo para o storage da API e devolve a URL pública.
export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file, file.name);
  const { url } = await apiFetch<{ url: string }>('/upload', { method: 'POST', body: form });
  return url;
}

export async function uploadImageAttachments(files: File[]): Promise<Attachment[]> {
  const urls = await Promise.all(files.map(uploadImage));
  return urls.map((url) => ({ type: 'image', url }));
}

// Experience type with ID for admin panel
export type Experience = ExperiencePayload & {
  id: string;
};

// Experience type with ID for routes panel
export type Route = RoutePayload & {
  id: string;
  createdAt?: string;
};

let categoriesPromise: Promise<Category[]> | null = null;

export function getCategories(): Promise<Category[]> {
  categoriesPromise ??= apiFetch<Category[]>('/manage/categories').catch((err) => {
    categoriesPromise = null;
    throw err;
  });
  return categoriesPromise;
}

export async function getTags(): Promise<TagOption[]> {
  return apiFetch<TagOption[]>('/manage/tags');
}

// Get all experiences (admin)
export async function getAllExperiences(): Promise<Experience[]> {
  return apiFetch<Experience[]>('/manage/experiences');
}

// Get all routes (admin)
export async function getAllRoutes(): Promise<Route[]> {
  return apiFetch<Route[]>('/manage/routes');
}

// Get single experience by ID
export async function getExperienceById(id: string): Promise<Experience | null> {
  try {
    return await apiFetch<Experience>(`/manage/experiences/${encodeURIComponent(id)}`);
  } catch (err) {
    if ((err as { status?: number }).status === 404) return null;
    throw err;
  }
}

// Update experience
export async function updateExperience(
  id: string,
  experience: Partial<ExperiencePayload>,
): Promise<void> {
  await apiFetch(`/manage/experiences/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: experience,
  });
}

// Update route
export async function updateRoute(id: string, route: Partial<RoutePayload>): Promise<void> {
  await apiFetch(`/manage/routes/${encodeURIComponent(id)}`, { method: 'PATCH', body: route });
}

// Delete experience
export async function deleteExperience(id: string): Promise<void> {
  await apiFetch(`/manage/experiences/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// Delete route
export async function deleteRoute(id: string): Promise<void> {
  await apiFetch(`/manage/routes/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// Dados do usuário logado. A API só expõe o próprio perfil, então `uid` precisa
// ser o do usuário autenticado.
export async function getUserData(uid: string): Promise<UserData | null> {
  try {
    if (auth?.currentUser?.uid !== uid) return null;
    const me = await apiFetch<MeResponse>('/me');
    return {
      email: me.email ?? '',
      displayName: me.name,
      cpf: me.cpf,
      phone: me.phone,
      isAdmin: me.isAdmin,
    };
  } catch (error) {
    console.error('Error fetching user data:', error);
    return null;
  }
}

// Experiências do usuário logado.
export async function getMyExperiences(): Promise<Experience[]> {
  return apiFetch<Experience[]>('/me/experiences');
}
