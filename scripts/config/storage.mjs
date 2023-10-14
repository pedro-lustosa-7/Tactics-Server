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
  storage.expires = new Date( '2023-08-01T06:00Z' );

  // Armazena baralhos iniciais
  storage.starterDecks = ( async function () {
    // Identificadores
    var { decksDir } = m.uri,
        decksArray = [];

    // Captura conteúdo dos baralhos inicias em respectivos objetos
    for( let i = 1; i <= 2; i++ ) decksArray.push( JSON.parse( await m.fileSystem.readFile( `${ decksDir }/starter-${ i }.json`, 'utf8' ) ) );

    // Retorna arranjo com baralhos iniciais
    return decksArray;
  } )().then( data => storage.starterDecks = data );

  // Inicia armazenamento de arquivos a serem servidos pelo servidor
  storage.init = async function () {
    // Identificadores
    var { assets } = this;

    // Aguarda armazenamento de arquivos, segundo seu tipo
    await Promise.all( [
      this.storeWebpages( assets.webpages ),
      this.storeAssets( assets.styles, [ '.css' ] ),
      this.storeAssets( assets.scripts, [ '.js', '.mjs' ] ),
      this.storeAssets( assets.images, [ '.png', '.jpg', '.jpeg', '.webp' ] ),
      this.storeAssets( assets.audio, [ '.mp3' ] ),
      this.storeAssets( assets.fonts, [ '.png', '.woff2' ] )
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
    var targetExtensions = [ '.html', '.htm' ];

    // Itera por caminhos a serem armazenados
    for( let path of paths ) {
      // Coleta dados sobre o caminho
      let pathStats = await m.fileSystem.stat( path ),
          modifiedDate = pathStats.mtime;

      // Para caso caminho seja um diretório
      if( pathStats.isDirectory() ) {
        // Captura caminhos dentro de si
        let directoryPaths = await m.fileSystem.readdir( path );

        // Itera por caminhos dentro de si
        await this.storeWebpages( directoryPaths.map( subPath => path + '/' + subPath ) );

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

      // Define data de modificação
      this.files[ path ].lastModified = modifiedDate.toGMTString();

      // Define controle do cache
      this.files[ path ].cacheControl = 'no-store';
    }
  }

  // Armazena ativos diversos
  storage.storeAssets = async function ( paths, targetExtensions ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( [ paths, targetExtensions ].every( argument => Array.isArray( argument ) ) );
      m.assert( paths.every( path => path && typeof path == 'string' ) );
      m.assert( targetExtensions.every( extension => typeof extension == 'string' && extension.startsWith( '.' ) ) );
    }

    // Itera por caminhos a serem armazenados
    for( let path of paths ) {
      // Coleta dados sobre o caminho
      let pathStats = await m.fileSystem.stat( path ),
          modifiedDate = pathStats.mtime;

      // Para caso caminho seja um diretório
      if( pathStats.isDirectory() ) {
        // Captura caminhos dentro de si
        let directoryPaths = await m.fileSystem.readdir( path );

        // Itera por caminhos dentro de si
        await this.storeAssets( directoryPaths.map( subPath => path + '/' + subPath ), targetExtensions );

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
      this.files[ path ].contentType = m.mime.lookup( pathExtension );

      // Define tamanho em bytes do conteúdo
      this.files[ path ].contentLength = Buffer.byteLength( this.files[ path ].content );

      // Define data de modificação
      this.files[ path ].lastModified = modifiedDate.toGMTString();

      // Define controle do cache
      this.files[ path ].cacheControl = 'private, must-revalidate';

      // Define Etag
      this.files[ path ].eTag = m.crypto.createHash( 'sha1' ).update( this.files[ path ].lastModified ).digest( 'hex' );

      // Define tempo de expiração
      this.files[ path ].expires = this.expires;

      // Caso ambiente seja o de desenvolvimento, avança iteração
      if( m.app.isInDevelopment ) continue;

      // Caso extensão do arquivo não seja uma textual, avança iteração
      if( ![ '.txt', '.css', '.js', '.mjs' ].includes( pathExtension ) ) continue;

      // Identificadores para comprimir o arquivo
      let destinyFileName = path + '.gz',
          sourceFile = await m.fileSystem.open( path ),
          destinyFile = await m.fileSystem.open( destinyFileName, 'w' );

      // Comprime conteúdo do arquivo
      await m.stream.pipeline( sourceFile.createReadStream(), m.zlib.createGzip(), destinyFile.createWriteStream() );

      // Captura conteúdo comprimido do arquivo
      this.files[ path ].encodedContent = await m.fileSystem.readFile( destinyFileName );

      // Define tamanho em bytes do conteúdo comprimido
      this.files[ path ].encodedContentLength = Buffer.byteLength( this.files[ path ].encodedContent );
    }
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
    `${ m.uri.siteRoot }/styles`,
    `${ m.uri.siteRoot }/manual/styles`,
    `${ m.uri.gameRoot }/styles`
  ];

  // Arranjo com arquivos de script a serem armazenados
  storageAssets.scripts = [
    `${ m.uri.siteRoot }/scripts`,
    `${ m.uri.siteRoot }/manual/scripts`,
    `${ m.uri.gameRoot }/scripts`
  ];

  // Arranjo com imagens a serem armazenadas
  storageAssets.images = [
    `${ m.uri.siteRoot }/assets/images/backgrounds`,
    `${ m.uri.siteRoot }/assets/images/icons`,
    `${ m.uri.siteRoot }/assets/images/manual`,
    `${ m.uri.gameRoot }/assets/images/sprite-sheets`
  ];

  // Arranjo com áudios a serem armazenados
  storageAssets.audio = [
    `${ m.uri.gameRoot }/assets/audios`
  ];

  // Arranjo com fontes a serem armazenadas
  storageAssets.fonts = [
    `${ m.uri.siteRoot }/assets/fonts`,
    `${ m.uri.gameRoot }/assets/fonts/bitmap/source-sans-pro/source-sans-pro-16.png`,
    `${ m.uri.gameRoot }/assets/fonts/bitmap/source-sans-pro/source-sans-pro-22.png`
  ];
}
