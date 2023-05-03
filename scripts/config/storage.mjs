// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const storage = {};

/// Propriedades iniciais
defineProperties: {
  // Ativos a serem armazenados
  storage.assets = {};

  // Informações sobre arquivos cujo conteúdo foi armazenado
  storage.files = {};

  // Próxima data de expiração padrão dos caches
  storage.expires = new Date( '2023-05-08T06:00Z' );

  // Inicia armazenamento de arquivos a serem servidos pelo servidor
  storage.init = async function () {
    // Identificadores
    var { assets } = this;

    // Aguarda armazenamento de arquivos, segundo seu tipo
    await Promise.all( [
      this.storeWebpages( assets.webpages ),
      this.storeStyles( assets.styles ),
      this.storeScripts( assets.scripts ),
      this.storeImages( assets.images ),
      this.storeAudio( assets.audio ),
      this.storeFonts( assets.fonts )
    ] );

    // Retorna arquivos armazenados
    return this.files;
  }

  // Armazena arquivos de HTML
  storage.storeWebpages = async function ( paths ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( Array.isArray( paths ) );
      m.assert( paths.every( path => path && typeof path == 'string' ) );
    }

    // Identificadores
    var targetExtensions = [ '.html' ];

    // Itera por caminhos a serem armazenados
    for( let path of paths ) {
      // Coleta dados sobre o caminho
      let pathStats = await m.fileSystem.stat( path ),
          modifiedDate = pathStats.mtime;

      // Para caso caminho seja um diretório
      if( pathStats.isDirectory() ) {
        // Itera por caminhos dentro de si
        await this.storeWebpages( await m.fileSystem.readdir( path ) );

        // Avança iteração
        continue;
      }

      // Coleta extensão do caminho
      let pathExtension = m.path.extname( path );

      // Filtra extensões fora do escopo da função
      if( !targetExtensions.includes( pathExtension ) ) continue;

      // Registra arquivo no objeto de arquivos
      this.files[ path ] = {};

      // Define conteúdo do arquivo
      this.files[ path ].content = await m.fileSystem.readFile( path, 'utf8' );

      // Define tipo de conteúdo
      this.files[ path ].contentType = 'text/html';

      // Define diretiva de cache do conteúdo
      this.files[ path ].cacheControl = 'no-store';

      // Define data de modificação
      this.files[ path ].modifiedDate = modifiedDate.toGMTString();
    }
  }

  // Armazena arquivos de estilo
  storage.storeStyles = async function ( paths ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( Array.isArray( paths ) );
      m.assert( paths.every( path => path && typeof path == 'string' ) );
    }

    // Identificadores
    var targetExtensions = [ '.css' ];

    // Itera por caminhos a serem armazenados
    for( let path of paths ) {
      // Coleta dados sobre o caminho
      let pathStats = await m.fileSystem.stat( path ),
          modifiedDate = pathStats.mtime;

      // Para caso caminho seja um diretório
      if( pathStats.isDirectory() ) {
        // Itera por caminhos dentro de si
        await this.storeWebpages( await m.fileSystem.readdir( path ) );

        // Avança iteração
        continue;
      }

      // Coleta extensão do caminho
      let pathExtension = m.path.extname( path );

      // Filtra extensões fora do escopo da função
      if( !targetExtensions.includes( pathExtension ) ) continue;

      // Registra arquivo no objeto de arquivos
      this.files[ path ] = {};

      // Define conteúdo do arquivo
      this.files[ path ].content = await m.fileSystem.readFile( path );

      // Define tipo de conteúdo
      this.files[ path ].contentType = 'text/css';

      // Define diretiva de cache do conteúdo
      this.files[ path ].cacheControl = 'private, must-revalidate';

      // Define data de modificação
      this.files[ path ].modifiedDate = modifiedDate.toGMTString();
    }
  }

  // Armazena arquivos de script
  storage.storeScripts = async function () {

  }

  // Armazena arquivos de imagens
  storage.storeImages = async function () {

  }

  // Armazena arquivos de áudio
  storage.storeAudio = async function () {

  }

  // Armazena arquivos de fontes
  storage.storeFonts = async function () {

  }

  // Atribuição de propriedades de 'assets'
  let storageAssets = storage.assets;

  // Arranjo com arquivos de HTML a serem armazenados
  storageAssets.webpages = [
    `${ m.uri.siteRoot }/manual/tactics-manual.html`,
    `${ m.uri.gameRoot }/tactics-game.html`
  ];

  // Arranjo com arquivos de estilo a serem armazenados
  storageAssets.styles = [
    `${ m.uri.siteRoot }/styles/`,
    `${ m.uri.siteRoot }/manual/styles/`,
    `${ m.uri.gameRoot }/styles/`
  ];

  // Arranjo com arquivos de script a serem armazenados
  storageAssets.scripts = [
    `${ m.uri.siteRoot }/scripts/`,
    `${ m.uri.siteRoot }/manual/scripts/`,
    `${ m.uri.gameRoot }/scripts/`
  ];

  // Arranjo com imagens a serem armazenadas
  storageAssets.images = [
    `${ m.uri.siteRoot }/assets/images/backgrounds/`,
    `${ m.uri.siteRoot }/assets/images/icons/`,
    `${ m.uri.siteRoot }/assets/images/manual/`,
    `${ m.uri.gameRoot }/assets/images/sprite-sheets`
  ];

  // Arranjo com áudios a serem armazenados
  storageAssets.audio = [
    `${ m.uri.gameRoot }/assets/audios/`
  ];

  // Arranjo com fontes a serem armazenadas
  storageAssets.fonts = [
    `${ m.uri.siteRoot }/assets/fonts/`,
    `${ m.uri.gameRoot }/assets/fonts/bitmap/source-sans-pro/source-sans-pro-16.png`,
    `${ m.uri.gameRoot }/assets/fonts/bitmap/source-sans-pro/source-sans-pro-22.png`
  ];
}
