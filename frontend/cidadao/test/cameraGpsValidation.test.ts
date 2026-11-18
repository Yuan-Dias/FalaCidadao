import { describe, it } from 'node:test';
import assert from 'node:assert';
import { REGRAS_DEMANDA } from '@falacidadao/shared';

describe('Frontend - Validação Sincronizada de Foto e GPS (Seção 7 / NC-05)', () => {
    function validarCapturaGps(pos: {
        latitude: number;
        longitude: number;
        accuracy: number;
        timestamp: number;
    }, timestampFoto: number): { valido: boolean; motivo?: string } {
        const agora = Date.now();
        const idadeGpsMs = agora - pos.timestamp;

        if (idadeGpsMs > REGRAS_DEMANDA.GPS_FRESCO_MAX_IDADE_MS) {
            return { valido: false, motivo: 'GPS desatualizado' };
        }

        if (pos.accuracy > REGRAS_DEMANDA.GPS_PRECISAO_MAXIMA_METROS) {
            return { valido: false, motivo: 'Precisão GPS insuficiente' };
        }

        if (isNaN(pos.latitude) || isNaN(pos.longitude) || pos.latitude < -90 || pos.latitude > 90 || pos.longitude < -180 || pos.longitude > 180) {
            return { valido: false, motivo: 'Coordenadas inválidas' };
        }

        const deltaTemporalMs = Math.abs(timestampFoto - pos.timestamp);
        if (deltaTemporalMs > REGRAS_DEMANDA.DELTA_TEMPORAL_FOTO_GPS_MAX_MS) {
            return { valido: false, motivo: 'Diferença temporal excessiva' };
        }

        return { valido: true };
    }

    it('deve aceitar captura com GPS fresco (< 15s) e precisão adequada (< 200m)', () => {
        const agora = Date.now();
        const res = validarCapturaGps({
            latitude: -23.5505,
            longitude: -46.6333,
            accuracy: 15,
            timestamp: agora - 1000,
        }, agora);

        assert.strictEqual(res.valido, true);
    });

    it('deve rejeitar captura com GPS antigo (> 15s)', () => {
        const agora = Date.now();
        const res = validarCapturaGps({
            latitude: -23.5505,
            longitude: -46.6333,
            accuracy: 25,
            timestamp: agora - 20000, // 20s atrás
        }, agora);

        assert.strictEqual(res.valido, false);
        assert.strictEqual(res.motivo, 'GPS desatualizado');
    });

    it('deve rejeitar captura com precisão GPS acima de 200m', () => {
        const agora = Date.now();
        const res = validarCapturaGps({
            latitude: -23.5505,
            longitude: -46.6333,
            accuracy: 350, // 350m > 200m
            timestamp: agora - 500,
        }, agora);

        assert.strictEqual(res.valido, false);
        assert.strictEqual(res.motivo, 'Precisão GPS insuficiente');
    });

    it('deve rejeitar captura com diferença temporal excessiva entre foto e fixação GPS (> 15s)', () => {
        const agora = Date.now();
        const res = validarCapturaGps({
            latitude: -23.5505,
            longitude: -46.6333,
            accuracy: 10,
            timestamp: agora - 2000,
        }, agora + 18000); // Frame tirado 18s depois

        assert.strictEqual(res.valido, false);
        assert.strictEqual(res.motivo, 'Diferença temporal excessiva');
    });

    it('deve rejeitar coordenadas fora dos limites globais', () => {
        const agora = Date.now();
        const res = validarCapturaGps({
            latitude: 95.0, // Inválido
            longitude: -46.6333,
            accuracy: 10,
            timestamp: agora,
        }, agora);

        assert.strictEqual(res.valido, false);
        assert.strictEqual(res.motivo, 'Coordenadas inválidas');
    });
});
