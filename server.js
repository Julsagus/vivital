const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const nodemailer = require('nodemailer');
const bcrypt = require('bcrypt');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración del motor de vistas
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(session({
    secret: process.env.SESSION_SECRET || 'vivital_secret_key',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 3600000 }
}));

// Configuración de Nodemailer
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// Base de datos simulada en memoria
const users = [];
const contactMessages = [];

// Middleware para verificar autenticación
const isAuthenticated = (req, res, next) => {
    if (req.session.user) {
        next();
    } else {
        res.redirect('/login');
    }
};

// Rutas principales
app.get('/', (req, res) => {
    res.render('index', { 
        title: 'ViVital - Salud Digital',
        user: req.session.user 
    });
});

app.get('/sobre-nosotros', (req, res) => {
    res.render('sobre-nosotros', { 
        title: 'Sobre Nosotros - ViVital',
        user: req.session.user 
    });
});

app.get('/contactanos', (req, res) => {
    res.render('contactanos', { 
        title: 'Contáctanos - ViVital',
        user: req.session.user,
        message: null 
    });
});

app.post('/contactanos', async (req, res) => {
    const { nombre, email, mensaje } = req.body;
    
    const newMessage = {
        id: Date.now(),
        nombre,
        email,
        mensaje,
        fecha: new Date().toISOString()
    };
    
    contactMessages.push(newMessage);
    
    // Enviar correo
    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: process.env.EMAIL_USER,
            subject: `Nuevo mensaje de contacto - ${nombre}`,
            html: `
                <h2>Nuevo mensaje de contacto</h2>
                <p><strong>Nombre:</strong> ${nombre}</p>
                <p><strong>Email:</strong> ${email}</p>
                <p><strong>Mensaje:</strong></p>
                <p>${mensaje}</p>
                <p><strong>Fecha:</strong> ${new Date().toLocaleString()}</p>
            `
        });
        
        res.render('contactanos', {
            title: 'Contáctanos - ViVital',
            user: req.session.user,
            message: '¡Mensaje enviado con éxito! Te contactaremos pronto.'
        });
    } catch (error) {
        console.error('Error al enviar correo:', error);
        res.render('contactanos', {
            title: 'Contáctanos - ViVital',
            user: req.session.user,
            message: 'Error al enviar el mensaje. Por favor intenta de nuevo.'
        });
    }
});

app.get('/donaciones', (req, res) => {
    res.render('donaciones', { 
        title: 'Donaciones - ViVital',
        user: req.session.user 
    });
});

// Rutas de autenticación
app.get('/registro', (req, res) => {
    res.render('registro', { 
        title: 'Registro - ViVital',
        user: req.session.user,
        error: null 
    });
});

app.post('/registro', async (req, res) => {
    const { 
        nombreCompleto, 
        documento, 
        direccion, 
        fechaNacimiento,
        tipoSangre,
        patologias,
        email,
        telefono,
        usuario,
        password 
    } = req.body;

    // Verificar si el usuario ya existe
    if (users.find(u => u.usuario === usuario)) {
        return res.render('registro', {
            title: 'Registro - ViVital',
            user: req.session.user,
            error: 'El nombre de usuario ya existe'
        });
    }

    // Encriptar contraseña
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = {
        id: users.length + 1,
        nombreCompleto,
        documento,
        direccion,
        fechaNacimiento,
        tipoSangre,
        patologias: patologias || 'Ninguna',
        email,
        telefono,
        usuario,
        password: hashedPassword,
        fechaRegistro: new Date().toISOString(),
        saldo: 250.00,
        creditos: 500
    };

    users.push(newUser);

    // Enviar correo de confirmación
    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: process.env.EMAIL_USER,
            subject: `Nuevo registro en ViVital - ${nombreCompleto}`,
            html: `
                <h2>Nuevo usuario registrado en ViVital</h2>
                <p><strong>Nombre:</strong> ${nombreCompleto}</p>
                <p><strong>Documento:</strong> ${documento}</p>
                <p><strong>Email:</strong> ${email}</p>
                <p><strong>Teléfono:</strong> ${telefono}</p>
                <p><strong>Dirección:</strong> ${direccion}</p>
                <p><strong>Fecha Nacimiento:</strong> ${fechaNacimiento}</p>
                <p><strong>Tipo de Sangre:</strong> ${tipoSangre}</p>
                <p><strong>Patologías:</strong> ${patologias || 'Ninguna'}</p>
                <p><strong>Usuario:</strong> ${usuario}</p>
                <p><strong>Fecha Registro:</strong> ${new Date().toLocaleString()}</p>
            `
        });
    } catch (error) {
        console.error('Error al enviar correo de registro:', error);
    }

    res.redirect('/login?registro=exitoso');
});

app.get('/login', (req, res) => {
    res.render('login', { 
        title: 'Iniciar Sesión - ViVital',
        user: req.session.user,
        error: null,
        registroExitoso: req.query.registro === 'exitoso'
    });
});

app.post('/login', async (req, res) => {
    const { usuario, password } = req.body;
    
    const user = users.find(u => u.usuario === usuario);
    
    if (user && await bcrypt.compare(password, user.password)) {
        req.session.user = {
            id: user.id,
            nombreCompleto: user.nombreCompleto,
            usuario: user.usuario,
            email: user.email,
            tipoSangre: user.tipoSangre,
            saldo: user.saldo,
            creditos: user.creditos
        };
        res.redirect('/dashboard');
    } else {
        res.render('login', {
            title: 'Iniciar Sesión - ViVital',
            user: req.session.user,
            error: 'Usuario o contraseña incorrectos',
            registroExitoso: false
        });
    }
});

app.get('/dashboard', isAuthenticated, (req, res) => {
    // Datos de ejemplo para el dashboard
    const medicamentos = [
        { nombre: 'Paracetamol 500mg', hora: '08:00', tomado: false },
        { nombre: 'Ibuprofeno 400mg', hora: '14:00', tomado: false },
        { nombre: 'Omeprazol 20mg', hora: '20:00', tomado: true }
    ];
    
    const farmaciasCercanas = [
        { nombre: 'Farmatodo', distancia: '250m', medicamento: 'Paracetamol', disponible: true, precio: '$3.50' },
        { nombre: 'Locatel', distancia: '400m', medicamento: 'Paracetamol', disponible: true, precio: '$3.25' },
        { nombre: 'Farmahorro', distancia: '600m', medicamento: 'Paracetamol', disponible: false, precio: '-' }
    ];
    
    res.render('dashboard', {
        title: 'Dashboard - ViVital',
        user: req.session.user,
        medicamentos,
        farmaciasCercanas
    });
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});