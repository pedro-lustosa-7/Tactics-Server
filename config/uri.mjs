// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const uri = {};

/// Propriedades iniciais
defineProperties: {
  // Raiz do servidor
  uri.serverRoot = '/etc/tactics-server';

  // Raiz do site
  uri.siteRoot = m.app.isInDevelopment ? '/home/pedro/Projetos/Web/tactics' : '/var/www/html';

  // Caminhos para certificados
  uri.certificates = {};

  // Atribuição de propriedades de 'certificates'
  let certificates = uri.certificates;

  /// Certificado de SSL
  certificates.ssl = m.app.isInDevelopment ? `${ uri.serverRoot }/misc/ssl/cert.pem` : `/etc/letsencrypt/live/${ m.app.names.canonical }/fullchain.pem`;

  /// Chave do certificado de SSL
  certificates.sslKey = m.app.isInDevelopment ? `${ uri.serverRoot }/misc/ssl/private.pem` : `/etc/letsencrypt/live/${ m.app.names.canonical }/privkey.pem`;
}
