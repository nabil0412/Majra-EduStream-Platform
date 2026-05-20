import { Router } from 'express';
import { loginUser, refreshToken, registerEducator, registerStudent } from '../controllers/auth.controller';

const router = Router();

// POST /auth/register/student
router.post('/register/student', registerStudent);

// POST /auth/login
router.post('/login', loginUser);

// POST /auth/register/educator
router.post('/register/educator', registerEducator);

// POST /auth/refresh-token
router.post('/refresh-token', refreshToken);

export default router;
