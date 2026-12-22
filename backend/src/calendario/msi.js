// Meses sin intereses: apagados hasta que la cuenta de Stripe los tenga configurados (3 meses, y 6 meses desde $3,600).
// Se prenden con CALENDARIO_MSI=1 en el servicio api; así la página nunca promete algo que Stripe no va a ofrecer.
export const msiActivo = () => /^(1|true|si|sí)$/i.test(process.env.CALENDARIO_MSI || '');
