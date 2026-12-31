import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../../core/auth.middleware.js';

export async function integrationRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  // Clearly labeled development simulators — never presented as live hardware readings
  app.get('/weighbridge/simulate-reading', async () => {
    const grossWeightMt = Number((18 + Math.random() * 14).toFixed(2));
    const tareWeightMt = Number((5.2 + Math.random() * 2.5).toFixed(2));
    return {
      success: true,
      data: {
        simulated: true,
        entrySource: 'HARDWARE_SIMULATED',
        protocol: 'RS232_SERIAL_ADAPTER_SIMULATOR',
        weighbridgeNo: 'WB-01',
        grossWeightMt,
        tareWeightMt,
        timestamp: new Date().toISOString(),
        disclaimer: 'SIMULATED HARDWARE READING FOR DEVELOPMENT ONLY',
      },
    };
  });

  app.get('/energy-meter/simulate-reading', async () => {
    const grossGenKwh = Number((18000 + Math.random() * 4000).toFixed(1));
    const auxConsumedKwh = Number((grossGenKwh * 0.14).toFixed(1));
    return {
      success: true,
      data: {
        simulated: true,
        source: 'METER_SIMULATED',
        protocol: 'MODBUS_TCP_ADAPTER_SIMULATOR',
        grossGenKwh,
        auxConsumedKwh,
        netExportKwh: Number((grossGenKwh - auxConsumedKwh).toFixed(1)),
        timestamp: new Date().toISOString(),
        disclaimer: 'SIMULATED METER READING FOR DEVELOPMENT ONLY',
      },
    };
  });
}
