// Módulos
import * as fileSystem from 'node:fs';
import bcrypt from 'bcrypt';

// Endereço padrão para arquivos de autenticação
const authPath = '/etc/tactics-server/misc/auth';

// Gera nova entrada para arquivo de autenticação
export function createEntry( user, password, realm = 'access' ) {
  // Identificadores
  var authFile = authPath + `/${ realm }.txt`,
      authFileData = parseFile( realm ),
      hashedPassword = bcrypt.hashSync( password, 10 ),
      textToInsert = `${ user }:${ hashedPassword }\n`;

  // Lança um erro caso usuário pasado já tenha uma entrada no arquivo alvo
  if( authFileData.some( line => line[ 0 ] == user ) ) throw new Error( `The user "${ user }" already has an entry in the "${ authFile }" file.` );

  // Inseri dados passados no arquivo de autenticação
  fileSystem.appendFileSync( authFile, textToInsert );

  // Retorna texto inserido
  return textToInsert.trimEnd();
}

// Atualiza entrada de arquivo de autenticação
export function updateEntry( user, password, realm = 'access' ) {
  // Identificadores
  var authFile = authPath + `/${ realm }.txt`,
      authFileData = parseFile( realm );

  // Tenta remover entrada de usuário passado, e retorna um erro caso ela não exista
  if( !removeEntry( user, realm ) ) throw new Error( `The user "${ user }" has no entry in the "${ authFile }" file.` );

  // Readiciona usuário no arquivo de autenticação, com a nova senha passada
  return createEntry( user, password, realm );
}

// Remove entrada de arquivo de autenticação
export function removeEntry( user, realm = 'access' ) {
  // Identificadores
  var authFile = authPath + `/${ realm }.txt`,
      authFileData = parseFile( realm ),
      userEntry = authFileData.find( line => line[ 0 ] == user )?.join( ':' ) ?? false,
      textToInsert = authFileData.filter( line => line[ 0 ] != user ).map( line => line.join( ':' ) ).join( '\n' ) + '\n';

  // Limpa arquivo de autenticação, e reinseri seus dados atuais com a entrada alvo filtrada
  if( textToInsert.trim() ) fileSystem.writeFileSync( authFile, textToInsert );

  // Retorna entrada de usuário removido; caso ela não tenha existido, retorna 'false'
  return userEntry;
}

// Retorna dados de um arquivo de autenticação
export function parseFile ( realm = 'access' ) {
  // Identificadores
  var authFile = authPath + `/${ realm }.txt`,
      authContent = fileSystem.readFileSync( authFile, 'utf8' ),
      contentArray = authContent.split( '\n' ).filter( line => line.trim() ).map( line => line.split( ':' ) );

  // Retorna arranjo com dados do arquivo
  return contentArray;
}
