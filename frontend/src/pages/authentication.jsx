import * as React from 'react';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import CssBaseline from '@mui/material/CssBaseline';
import TextField from '@mui/material/TextField';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Typography from '@mui/material/Typography';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { AuthContext } from '../contexts/AuthContext';
import { Snackbar } from '@mui/material';
import { useNavigate } from 'react-router-dom';



// TODO remove, this demo shouldn't need to reset the theme.

const defaultTheme = createTheme();

export default function Authentication() {

    const navigate = useNavigate();

    

    const [username, setUsername] = React.useState("");
    const [password, setPassword] = React.useState("");
    const [name, setName] = React.useState("");
    const [error, setError] = React.useState();
    const [message, setMessage] = React.useState();


    const [formState, setFormState] = React.useState(0);

    const [open, setOpen] = React.useState(false)


    const { handleRegister, handleLogin } = React.useContext(AuthContext);

    let handleAuth = async () => {
        try {
            if (formState === 0) {

                let result = await handleLogin(username, password)


            }
            if (formState === 1) {
                let result = await handleRegister(name, username, password);
                console.log(result);
                setUsername("");
                setMessage(result);
                setOpen(true);
                setError("")
                setFormState(0)
                setPassword("")
            }
        } catch (err) {

            console.log(err);
            let message = (err.response.data.message);
            setError(message);
        }
    }


    return (
        <ThemeProvider theme={defaultTheme}>
            <Grid container component="main" sx={{ minHeight: '100vh' }}>
                <CssBaseline />
                {/* Left side with background image and overlay/branding */}
                <Grid item xs={12} sm={6} md={7}
                    sx={{
                        position: 'relative',
                        minHeight: { xs: 260, sm: '100vh' },
                        height: { xs: 260, sm: 'auto' },
                        backgroundImage: "url('https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1400&q=80')",
                        backgroundRepeat: 'no-repeat',
                        backgroundColor: (t) =>
                            t.palette.mode === 'light' ? t.palette.grey[50] : t.palette.grey[900],
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        display: 'flex',
                        alignItems: { xs: 'flex-end', sm: 'flex-end', md: 'flex-end' },
                        justifyContent: { xs: 'center', sm: 'flex-start', md: 'flex-start' },
                    }}
                >
                    {/* Overlay for better contrast */}
                    <Box sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        bgcolor: 'rgba(10, 24, 48, 0.45)',
                        zIndex: 1,
                    }} />
                    {/* Branding/logo/text in center */}
                    <Box sx={{
                        position: 'relative',
                        zIndex: 2,
                        width: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: { xs: 'center', sm: 'flex-start' },
                        justifyContent: 'flex-end',
                        px: { xs: 1, sm: 3, md: 8 },
                        pb: { xs: 2, sm: 4, md: 10 },
                        pt: { xs: 2, sm: 6, md: 8 },
                    }}>
                        <Box sx={{
                            background: 'rgba(20, 30, 60, 0.55)',
                            borderRadius: 6,
                            p: { xs: 1.5, sm: 2, md: 4 },
                            mb: { xs: 2, sm: 4 },
                            boxShadow: '0 4px 24px #0004',
                            maxWidth: { xs: 320, sm: 420, md: 480 },
                            width: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: { xs: 'center', sm: 'flex-start' },
                        }}>
                            <img src="/logo3.png" alt="Apna Video Call Logo" style={{ width: 60, height: 60, borderRadius: 12, boxShadow: '0 2px 12px #2228', marginBottom: 16 }} />
                            <Typography variant="h4" sx={{ color: '#fff', fontWeight: 800, mb: 1.5, textShadow: '0 2px 12px #0008', textAlign: { xs: 'center', sm: 'left' }, fontSize: { xs: 22, sm: 28, md: 44 }, lineHeight: 1.1 }}>
                                Apna Video Call
                            </Typography>
                            <Typography variant="h6" sx={{ color: '#e0e7ef', mb: 1, textAlign: { xs: 'center', sm: 'left' }, fontWeight: 400, letterSpacing: 1, maxWidth: 420, fontSize: { xs: 15, sm: 18 } }}>
                                Connect. Collaborate. Communicate.
                            </Typography>
                            <Typography variant="subtitle1" sx={{ color: '#b3c6e0', mb: 1.5, textAlign: { xs: 'center', sm: 'left' }, fontWeight: 400, fontSize: { xs: 13, sm: 16, md: 18 } }}>
                                "Bringing people together, wherever you are."
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 2, mt: 1, justifyContent: { xs: 'center', sm: 'flex-start' } }}>
                                <Avatar sx={{ bgcolor: '#fff', color: '#1976d2', width: 32, height: 32, fontSize: 18 }}>🎥</Avatar>
                                <Avatar sx={{ bgcolor: '#fff', color: '#1976d2', width: 32, height: 32, fontSize: 18 }}>💬</Avatar>
                                <Avatar sx={{ bgcolor: '#fff', color: '#1976d2', width: 32, height: 32, fontSize: 18 }}>🔒</Avatar>
                                <Avatar sx={{ bgcolor: '#fff', color: '#1976d2', width: 32, height: 32, fontSize: 18 }}>📱</Avatar>
                            </Box>
                        </Box>
                    </Box>
                </Grid>
                {/* Right side with form */}
                <Grid item xs={12} sm={6} md={5} component={Paper} elevation={8} square
                    sx={{
                        display: 'flex',
                        alignItems: 'right',
                        justifyContent: 'center',
                        background: 'linear-gradient(135deg, #f8fafc 60%, #e0e7ef 100%)',
                        position: 'relative',
                        overflow: 'hidden',
                    }}
                >
                    {/* Decorative background pattern */}
                    <Box sx={{
                        position: 'absolute',
                        top: 0,
                        right: 0,
                        width: '100%',
                        height: '80%',
                        pointerEvents: 'none',
                        zIndex: 0,
                        background: 'radial-gradient(circle at 80% 10%, #b3c6e0 8%, transparent 60%), radial-gradient(circle at 20% 90%, #e0e7ef 10%, transparent 60%)',
                    }} />
                    <Box
                        sx={{
                            width: '100%',
                            maxWidth: 500,
                            mx: 8,
                            my: 2,
                            p: 1,
                            borderRadius: 4,
                            boxShadow: 3,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            background: 'rgba(255,255,255,0.98)',
                            zIndex: 1,
                        }}
                    >
                        {/* Logo */}
                        <Box sx={{ mb: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <img src="/logo3.png" alt="Apna Video Call Logo" style={{ width: 64, height: 64, marginBottom: 8, borderRadius: 12, boxShadow: '0 2px 8px #b3c6e0' }} />
                            <Avatar sx={{ bgcolor: 'primary.main', width: 48, height: 48, mb: 1 }}>
                                <LockOutlinedIcon fontSize="medium" />
                            </Avatar>
                        </Box>
                        <Typography component="h1" variant="h5" sx={{ fontWeight: 700, mb: 2, textAlign: 'center' }}>
                            {formState === 0 ? 'Sign In to Apna Video Call' : 'Create Your Account'}
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 2, mb: 3, width: '100%' }}>
                            <Button
                                fullWidth
                                variant={formState === 0 ? 'contained' : 'outlined'}
                                color="primary"
                                onClick={() => setFormState(0)}
                                sx={{ fontWeight: 600 }}
                            >
                                Sign In
                            </Button>
                            <Button
                                fullWidth
                                variant={formState === 1 ? 'contained' : 'outlined'}
                                color="primary"
                                onClick={() => setFormState(1)}
                                sx={{ fontWeight: 600 }}
                            >
                                Sign Up
                            </Button>
                        </Box>
                        <Box component="form" noValidate sx={{ mt: 1, width: '100%' }}>
                            {formState === 1 && (
                                <TextField
                                    margin="normal"
                                    required
                                    fullWidth
                                    id="fullname"
                                    label="Full Name"
                                    name="fullname"
                                    value={name}
                                    autoFocus
                                    onChange={(e) => setName(e.target.value)}
                                />
                            )}
                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                id="username"
                                label="Username"
                                name="username"
                                value={username}
                                autoFocus={formState === 0}
                                onChange={(e) => setUsername(e.target.value)}
                            />
                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                name="password"
                                label="Password"
                                type="password"
                                id="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                            />
                            {error && (
                                <Typography color="error" sx={{ mt: 1, mb: 1, fontSize: 15, textAlign: 'center' }}>{error}</Typography>
                            )}
                            <Button
                                type="button"
                                fullWidth
                                variant="contained"
                                color="primary"
                                sx={{ mt: 3, mb: 2, fontWeight: 600, fontSize: 18, py: 1.2 }}
                                onClick={handleAuth}
                            >
                                {formState === 0 ? 'Sign In' : 'Sign Up'}
                            </Button>
                            <Button
                                type="button"
                                fullWidth
                                variant="outlined"
                                color="secondary"
                                sx={{ mb: 1, fontWeight: 600 }}
                                onClick={() => navigate('/')}
                            >
                                Return
                            </Button>
                        </Box>
                        {/* Footer */}
                        <Typography variant="caption" sx={{ mt: 4, color: '#789', textAlign: 'center', width: '100%' }}>
                            © {new Date().getFullYear()} Apna Video Call. All rights reserved.
                        </Typography>
                    </Box>
                </Grid>
            </Grid>
            <Snackbar
                open={open}
                autoHideDuration={4000}
                message={message}
                onClose={() => setOpen(false)}
            />
        </ThemeProvider>
    );
}