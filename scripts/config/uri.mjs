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

  // Raiz do jogo
  uri.gameRoot = uri.siteRoot + '/game';

  // Diretório de usuários
  uri.usersDir = `${ uri.serverRoot }/data/users`;

  // Diretório de baralhos
  uri.decksDir = `${ uri.serverRoot }/data/decks`;

  // Diretório de partidas
  uri.matchesDir = `${ uri.serverRoot }/data/matches`;

  // Diretório de registro de partidas
  uri.matchLogsDir = `${ uri.serverRoot }/data/match-logs`;

  // Diretório de sessões
  uri.sessionsDir = '/tmp/tactics-sessions';

  // Arquivo para log de sessões
  uri.sessionsLog = `${ uri.siteRoot }/game/users-log.txt`;

  // Foto de perfil padrão para usuários
  uri.defaultUserPhoto = `/assets/images/photos/user-placeholder.jpg`;

  // Caminhos para certificados
  let certificates = uri.certificates = {};

  /// Certificado de SSL
  certificates.ssl = m.app.isInDevelopment ? `${ uri.serverRoot }/misc/ssl/cert.pem` : `/etc/letsencrypt/live/${ m.app.names.canonical }/fullchain.pem`;

  /// Chave do certificado de SSL
  certificates.sslKey = m.app.isInDevelopment ? `${ uri.serverRoot }/misc/ssl/private.pem` : `/etc/letsencrypt/live/${ m.app.names.canonical }/privkey.pem`;

  // Caminhos para autenticações
  let auth = uri.auth = {};

  /// Autenticação de acesso
  auth.access = `${ uri.serverRoot }/misc/auth/access.txt`;
}
