import { useState, useEffect } from 'react';
import {
  Stack,
  Typography,
  useTheme,
  Grid,
  CircularProgress,
  Alert,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  InputAdornment,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import backgroundImg from '@/assets/BackgroundRegister.png';
import { TopBar } from '@/components/TopBar/TopBar';
import { GradientRoundButton } from '@/components/UI/Buttons/RoundButton.style';
import { useAuth } from '@/lib/useAuth';
import { useRouter } from 'next/navigation';
import { RoutesModal } from './RoutesModal';
import {
  createRouteOnly,
  deleteRoute,
  getAllRoutes,
  Route,
  RoutePayload,
  updateRoute,
} from '@/utils/service';
import { RoutesCard } from './RoutesCard';

export const Routes = () => {
  const theme = useTheme();
  const router = useRouter();
  const { user, loading: authLoading, isAdmin } = useAuth();

  const [routes, setRoutes] = useState<Route[]>([]);
  const [filteredRoutes, setFilteredRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<Route | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [routeToDelete, setRouteToDelete] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [toastOpen, setToastOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastSeverity, setToastSeverity] = useState<'success' | 'error' | 'info' | 'warning'>(
    'success',
  );

  const showToast = (
    message: string,
    severity: 'success' | 'error' | 'info' | 'warning' = 'info',
  ) => {
    setToastMessage(message);
    setToastSeverity(severity);
    setToastOpen(true);
  };

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push('/login');
      } else if (!isAdmin) {
        router.push('/home');
      }
    }
  }, [user, authLoading, isAdmin, router]);

  useEffect(() => {
    if (!authLoading && user && isAdmin) {
      loadRoutes();
    }
  }, [authLoading, user, isAdmin]);

  useEffect(() => {
    const normalizedSearch = searchTerm.toLowerCase();
    const filtered = routes.filter((route) => {
      const matchesSearch =
        searchTerm.trim() === '' ||
        route.name.toLowerCase().includes(normalizedSearch) ||
        route.experienceList?.some((exp) => exp.name.toLowerCase().includes(normalizedSearch));

      return matchesSearch;
    });

    setFilteredRoutes(filtered);
  }, [searchTerm, routes]);

  const loadRoutes = async () => {
    try {
      setLoading(true);
      const data = await getAllRoutes();
      setRoutes(data);
      setFilteredRoutes(data);
    } catch (error) {
      console.error('Error loading routes:', error);
      showToast('Erro ao carregar rotas', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (route: Route) => {
    setSelectedRoute(route);
    setModalOpen(true);
  };

  const handleCreate = () => {
    setSelectedRoute(null);
    setModalOpen(true);
  };

  const handleDelete = (id: string) => {
    setRouteToDelete(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!routeToDelete) return;

    try {
      await deleteRoute(routeToDelete);
      showToast('Rota deletada com sucesso', 'success');
      await loadRoutes();
    } catch (error) {
      console.error('Error deleting route:', error);
      showToast('Erro ao deletar rota', 'error');
    } finally {
      setDeleteDialogOpen(false);
      setRouteToDelete(null);
    }
  };

  const handleSave = async (routeData: Partial<RoutePayload> & { id?: string }) => {
    try {
      if (routeData.id) {
        const { id, ...updateData } = routeData;
        await updateRoute(id, updateData);
        showToast('Rota atualizada com sucesso', 'success');
      } else {
        if (!user?.uid) {
          showToast('Erro: usuário não autenticado', 'error');
          return;
        }
        await createRouteOnly(routeData as RoutePayload, user.uid);
        showToast('Rota criada com sucesso', 'success');
      }
      await loadRoutes();
      setModalOpen(false);
    } catch (error) {
      console.error('Error saving route:', error);
      showToast('Erro ao salvar rota', 'error');
    }
  };

  if (authLoading || loading) {
    return (
      <Stack
        width="100%"
        height="100vh"
        justifyContent="center"
        alignItems="center"
        sx={{
          backgroundImage: `url(${backgroundImg.src})`,
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
        }}
      >
        <CircularProgress sx={{ color: theme.palette.customPrimaryShades[600] }} />
      </Stack>
    );
  }

  return (
    <Stack
      width="100%"
      minHeight="100vh"
      padding={'1.5rem'}
      sx={{
        backgroundImage: `url(${backgroundImg.src})`,
        backgroundSize: 'cover',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      }}
    >
      <TopBar />

      <Stack
        width="90%"
        maxWidth="1400px"
        alignSelf="center"
        mt={4}
        spacing={3}
        sx={{
          backgroundColor: theme.palette.neutrals.formsWhite,
          borderRadius: '1rem',
          padding: '2rem',
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={2}
        >
          <Typography variant="h3" color={theme.palette.neutrals.darkGrey} fontWeight={700}>
            Painel de Rotas
          </Typography>
        </Stack>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-evenly"
          alignItems="center"
          gap={2}
        >
          <TextField
            placeholder="Buscar rotas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: theme.palette.neutrals.mediumGrey }} />
                </InputAdornment>
              ),
              sx: {
                backgroundColor: theme.palette.neutrals.formsWhite,
                borderRadius: '28px',
                '& .MuiOutlinedInput-notchedOutline': {
                  border: '1px solid ' + theme.palette.neutrals.mediumGrey,
                },
                height: '2.75rem',
                width: { xs: '100%', sm: '600px' },
                fontSize: '0.95rem',
              },
            }}
          />

          <GradientRoundButton
            onClick={handleCreate}
            sx={{ height: '2.75rem', px: 3, fontWeight: 500, fontSize: '0.95rem' }}
          >
            Nova Rota
          </GradientRoundButton>
        </Stack>

        {filteredRoutes.length === 0 && !loading && (
          <Stack alignItems="center" py={8}>
            <Typography variant="h6" color={theme.palette.neutrals.mediumGrey}>
              {searchTerm ? 'Nenhuma rota encontrada' : 'Nenhuma rota cadastrada ainda'}
            </Typography>
          </Stack>
        )}

        <Grid container spacing={3}>
          {filteredRoutes.map((route) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={route.id}>
              <RoutesCard route={route} onEdit={handleEdit} onDelete={handleDelete} />
            </Grid>
          ))}
        </Grid>
      </Stack>

      <RoutesModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        route={selectedRoute}
      />

      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        PaperProps={{
          sx: { borderRadius: '1rem' },
        }}
      >
        <DialogTitle>
          <Typography variant="h5" fontWeight={600}>
            Confirmar exclusão
          </Typography>
        </DialogTitle>
        <DialogContent>
          <Typography>Tem certeza que deseja deletar esta rota?</Typography>
          <Typography variant="body2" color="error" sx={{ mt: 1 }}>
            Esta ação não pode ser desfeita.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => setDeleteDialogOpen(false)}
            sx={{ color: theme.palette.neutrals.mediumGrey }}
          >
            Cancelar
          </Button>
          <Button
            onClick={confirmDelete}
            variant="contained"
            color="error"
            sx={{ borderRadius: '8px' }}
          >
            Deletar
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toastOpen}
        autoHideDuration={4000}
        onClose={() => setToastOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setToastOpen(false)} severity={toastSeverity} sx={{ width: '100%' }}>
          {toastMessage}
        </Alert>
      </Snackbar>
    </Stack>
  );
};
