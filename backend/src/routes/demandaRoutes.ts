import { Router } from 'express';
import { criarDemanda, buscarDemanda } from '../controllers/demandaController.js';

const router = Router();

router.post('/', criarDemanda);
router.get('/:protocolo', buscarDemanda);

export default router;