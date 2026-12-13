    process.env.TZ = 'America/Lima'; 
    const express = require('express');
    const app = express();
    const PORT = process.env.PORT || 10000;

    app.get('/', (req, res) => {
    res.send('Radar Cusco Operativo 🚀');
    });

    app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor de Render escuchando en el puerto ${PORT}`);
    });

   const {
        makeWASocket,
        useMultiFileAuthState,
        DisconnectReason,
        downloadMediaMessage,
        fetchLatestBaileysVersion
    } = require('@whiskeysockets/baileys');
    const { Boom } = require('@hapi/boom');
    const pino = require('pino');
    const qrcode = require('qrcode-terminal');
    // Lector de texto de imágenes y comandas.
    let createWorkerOCR = null;
    let workerOCRPromise = null;

    try {
        ({ createWorker: createWorkerOCR } = require('tesseract.js'));
    } catch (error) {
        console.warn(
            'Falta tesseract.js: no se podrá leer el texto de las imágenes.'
        );
    }

    // ==========================================
    // ⚙️ CONFIGURACIÓN Y ESTADO
    // ==========================================
    const MI_NUMERO_LIMPIO = "51930100974"; 
    const MI_JID = `${MI_NUMERO_LIMPIO}@s.whatsapp.net`;

    const GRUPOS_EXCLUIDOS = [
        "🏍️Wayqui Delivery🏍️",
        "Wayqui Delivery" // Por si acaso sin emojis
    ];

    let zonaPrioritaria = 'sanjeronimo'; 
    let modoTodos = false;
    let botActivo = true;

    let generacionEstadoBot = 0;

    const mensajesProcesados = new Set();
    const ultimasRespuestasGrupo = new Map(); // Para cooldown de grupos (Timestamps)
    const ultimasRespuestasEmisor = new Map(); // Para cooldown de emisores (Objetos)
    const nombresGruposCache = new Map();
    const bloqueosGrupo = new Map(); // 🔒 Candado directo por Grupo

    // Limpieza automática de memoria RAM (Cada 30 min)
    setInterval(() => {
        mensajesProcesados.clear();
        nombresGruposCache.clear();
        ultimasRespuestasEmisor.clear();
    }, 30 * 60 * 1000);

    // Configuración de Zonas
    const ZONAS_CONFIG = {
        'coyasullo': { nombre: 'COYASULLO', icono: '🟧' },
        'centro': { nombre: 'CENTRO', icono: '🏙️' },
        'wanchaq': { nombre: 'WANCHAQ', icono: '🟦' },
        'marcavalle': { nombre: 'MARCAVALLE', icono: '🟪' },
        'sansebastian': { nombre: 'SAN SEBASTIÁN', icono: '🟨' },
        'sanjeronimo': { nombre: 'abajo ', icono: '🟩' },
        'aeropuerto': { nombre: 'AEROPUERTO', icono: '✈️' },
        'todos': { nombre: 'TODOS', icono: '🌎' }
    };

    // ==========================================
    // 📍 BASE DE DATOS DE LOCALES POR ZONA
    // ==========================================
        const LOCALES = [
            // 🟧 COYASULLO
            { nombre: '🐙Deliv. Vichayito Collasuyo🐙', alias: ['🐙Deliv. Vichayito Collasuyo🐙', 'deliv vichayito collasuyo', 'vichayito collasuyo', 'vichayito'], zona: 'coyasullo' },
            { nombre: '🐔Delivery Águeda collasuyo🐔', alias: ['🐔Delivery Águeda collasuyo🐔', 'delivery agueda collasuyo', 'agueda collasuyo'], zona: 'coyasullo' },
            { nombre: '🎂Deliv. La Sarentina Collasuyo Deliv.🎂', alias: ['🎂Deliv. La Sarentina Collasuyo Deliv.🎂', 'deliv la sarentina collasuyo', 'la sarentina collasuyo', 'la sarentina'], zona: 'coyasullo' },
            { nombre: '🐔Deliv. Inti pollo collasuyo🐔', alias: ['🐔Deliv. Inti pollo collasuyo🐔', 'deliv inti pollo collasuyo', 'inti pollo collasuyo', 'inti pollo'], zona: 'coyasullo' },
            { nombre: '🐬Deliv. Popeyes Collasuyo cevichería 🐬', alias: ['🐬Deliv. Popeyes Collasuyo cevichería 🐬', 'popeyes collasuyo cevicheria', 'cevicheria popeye', 'popeye collasuyo'], zona: 'coyasullo' },
            
            // 🔴 CENTRO
            { nombre: '🍴Deliv. Santiago Yi chen🍴', alias: ['🍴Deliv. Santiago Yi chen🍴', 'deliv santiago yi chen', 'santiago yi chen'], zona: 'centro' },
            { nombre: '🐔WDelivery Don Pollero Centro🐔', alias: ['🐔WDelivery Don Pollero Centro🐔', 'wdelivery don pollero centro', 'don pollero centro', 'don pollero'], zona: 'centro' },
            { nombre: 'DELIVERYS MERCADO CENTRAL', alias: ['DELIVERYS MERCADO CENTRAL', 'deliverys mercado central', 'mercado central'], zona: 'centro' },
            { nombre: 'Delivery Saborita Ayacucho', alias: ['Delivery Saborita Ayacucho', 'delivery saborita ayacucho', 'saborita ayacucho', 'saborita'], zona: 'centro' },
            { nombre: '🍱Deliv. Kame House Centro 🍣🍣', alias: ['🍱Deliv. Kame House Centro 🍣🍣', 'deliv kame house centro', 'kame house centro'], zona: 'centro' },
            { nombre: '🎣Deliv. Jackili cevichería Pardo🎣', alias: ['🎣Deliv. Jackili cevichería Pardo🎣', 'deliv jackili cevicheria pardo', 'jackili cevicheria pardo', 'jackili pardo'], zona: 'centro' },
            { nombre: '🍛Deliverys la Gaucha🍛', alias: ['🍛Deliverys la Gaucha🍛', 'deliverys la gaucha', 'la gaucha'], zona: 'centro' },
            { nombre: '🍙Deliv. K-Food Cusco🍙', alias: ['🍙Deliv. K-Food Cusco🍙', 'deliv k food cusco', 'k food cusco'], zona: 'centro' },
            { nombre: '🍣 Sushi Cusco 🍣 (Wayqui)', alias: ['🍣 Sushi Cusco 🍣 (Wayqui)', 'sushi cusco wayki', 'sushi wayki', 'wayki sushi', 'mtwup4w9kiyye18vp8'], zona: 'centro' },
            { nombre: 'pollos quillabamba ayacucho', alias: ['quillabamba ayacucho', 'quillabamba centro'], zona: 'centro' },
            { nombre: 'chifa taypa', alias: ['taypa', 'chifa taypa'], zona: 'centro' },
            { nombre: 'la bodega 138', alias: ['bodega 138', 'la bodega'], zona: 'centro' },
            { nombre: 'limbus', alias: ['limbus', 'limbus restobar'], zona: 'centro' },
            { nombre: 'pachapapa', alias: ['pachapapa'], zona: 'centro' },
            { nombre: 'la bodeguita cubana', alias: ['bodeguita cubana'], zona: 'centro' },
            { nombre: 'inka burger', alias: ['inka burger'], zona: 'centro' },
            { nombre: 'de bocca', alias: ['de bocca'], zona: 'centro' },
            { nombre: 'fuego', alias: ['fuego'], zona: 'centro' },
            { nombre: 'nuna raymi', alias: ['nuna raymi'], zona: 'centro' },
            { nombre: 'el truco del sabor', alias: ['el truco del sabor', 'deliv el truco', 'truco del sabor'], zona: 'centro' },
            { nombre: 'wing peru', alias: ['wing peru', 'deliverys wing'], zona: 'centro' },
            { nombre: 'parada vegana', alias: ['parada vegana', 'vegana'], zona: 'centro' },
            { nombre: 'Deliverys ciciolina cafe', alias: ['Deliverys ciciolina cafe', 'cicciolina', 'cicciolina cafe', 'deliverys cicciolina'], zona: 'centro' },
            { nombre: 'vacho sanguchería', alias: ['vacho', 'vacho sangucheria', 'deliv vacho'], zona: 'centro' },
            { nombre: 'hayaku recoleta', alias: ['hayaku', 'hayaku recoleta', 'deliv hayaku recoleta', 'hayaku centro'], zona: 'centro' },
            { nombre: 'pardo misky factory', alias: ['pardo misky factory', 'pardo misky', 'deliv pardo miskyfactory'], zona: 'centro' },
            { nombre: '☕Deliv. La Basílica Centro☕', alias: ['☕Deliv. La Basílica Centro☕', 'deliv la basilica centro', 'la basilica centro', 'basilica centro'], zona: 'centro' },
            { nombre: '🍕Deliverys Hogar Belen🍕', alias: ['🍕Deliverys Hogar Belen🍕', 'deliverys hogar belen', 'pizza hogar belen', 'hogar belen'], zona: 'centro' },
            { nombre: '🍕Deliverys chez maggy🍕', alias: ['🍕Deliverys chez maggy🍕', 'deliverys chez maggy', 'chez maggy'], zona: 'centro' },
            { nombre: '🍕Deliverys BonnaPizzas🍕', alias: ['🍕Deliverys BonnaPizzas🍕', 'deliverys bonnapizzas', 'bonnapizzas', 'bonna pizzas'], zona: 'centro' },   
            // 🟦 WANCHAQ
            { nombre: 'DELIVERYS EL CARBON', alias: ['DELIVERYS EL CARBON', 'deliverys el carbon', 'el carbon', 'el carbón'], zona: 'wanchaq' },
            { nombre: 'Pachas Burger Confraternidad 🍔', alias: ['Pachas Burger Confraternidad 🍔', 'pachas burger confraternidad', 'pachas burger'], zona: 'wanchaq' },
            { nombre: '🍕Deliv. Marengo pizzeria🍕', alias: ['🍕Deliv. Marengo pizzeria🍕', 'deliv marengo pizzeria', 'marengo pizzeria'], zona: 'wanchaq' },
            { nombre: 'CEVICHERIA INKAMAR', alias: ['CEVICHERIA INKAMAR', 'cevicheria inkamar', 'inkamar'], zona: 'wanchaq' },
            { nombre: '🦐🦞🦀Cevicheria lo justo🐟🐠🐋', alias: ['🦐🦞🦀Cevicheria lo justo🐟🐠🐋', 'cevicheria lo justo', 'cevichería lo justo'], zona: 'wanchaq' },
            { nombre: '🍞Deliv. Mamá Berna Túpac Amaru🍞', alias: ['🍞Deliv. Mamá Berna Túpac Amaru🍞', 'deliv mama berna tupac amaru', 'mama berna tupac amaru'], zona: 'wanchaq' },
            { nombre: '⭐🐷Deliverys ODA🐷⭐', alias: ['⭐🐷Deliverys ODA🐷⭐', 'deliverys oda', 'delivery oda'], zona: 'wanchaq' },
            { nombre: '🐔Deliv. Don Guille 28 de Julio🐔', alias: ['🐔Deliv. Don Guille 28 de Julio🐔', 'deliv don guille 28 de julio', 'don guille 28 de julio'], zona: 'wanchaq' },
            { nombre: '🐓Deliv. Roly 28 de julio🐓', alias: ['🐓Deliv. Roly 28 de julio🐓', 'deliv roly 28 de julio', 'roly 28 de julio'], zona: 'wanchaq' },
            { nombre: '🐟Deliv. Riomar Mariscal Gamarra🐟', alias: ['🐟Deliv. Riomar Mariscal Gamarra🐟', 'deliv riomar mariscal gamarra', 'riomar mariscal gamarra'], zona: 'wanchaq' },
            { nombre: '🐔Deliv. Nina Pollería Alameda🐔', alias: ['🐔Deliv. Nina Pollería Alameda🐔', 'deliv nina polleria alameda', 'nina polleria alameda', 'nina alameda'], zona: 'wanchaq' },
            { nombre: '🥯Delivery picarones ovalo', alias: ['🥯Delivery picarones ovalo', 'delivery picarones ovalo', 'picarones ovalo'], zona: 'wanchaq' },
            { nombre: '🐔Deliverys Lola Polleria🐔', alias: ['🐔Deliverys Lola Polleria🐔', 'deliverys lola polleria', 'lola polleria'], zona: 'wanchaq' },
            { nombre: 'lav óvalo', alias: ['lav ovalo', 'wde | lav ovalo'], zona: 'wanchaq' },
            { nombre: 'cevichería reymar', alias: ['reymar', 'reymar garcilaso', 'cevicheria reymar'], zona: 'wanchaq' },
            { nombre: 'don gato', alias: ['don gato', 'gato'], zona: 'wanchaq' },
            { nombre: 'punto acai', alias: ['punto acai', 'acai'], zona: 'wanchaq' },
            { nombre: 'empanadas y punto', alias: ['empanadas y punto'], zona: 'wanchaq' },
            { nombre: 'zona logística', alias: ['zona logistica', 'zona log'], zona: 'wanchaq' },
            { nombre: 'punto fit wanchaq', alias: ['punto fit wanchaq'], zona: 'wanchaq' },
            { nombre: 'roly quillabamba', alias: ['roly quillabamba'], zona: 'wanchaq' },
            { nombre: 'pollería atípico', alias: ['polleria atipico', 'atipico'], zona: 'wanchaq' },
            { nombre: 'óvalo pachacútec', alias: ['ovalo pachacutec', 'pachacutec'], zona: 'wanchaq' },
            { nombre: 'el bijao', alias: ['el bijao', 'bijao'], zona: 'wanchaq' },
            { nombre: '🍕Deliverys PIZZAHOGAR Mariscal🍕', alias: ['🍕Deliverys PIZZAHOGAR Mariscal🍕', 'pizza hogar', 'pizzahogar mariscal'], zona: 'wanchaq' },
            { nombre: 'delivery las donas', alias: ['delivery las donas', 'las donas'], zona: 'wanchaq' },
            { nombre: 'delicias del carmen', alias: ['delicias del carmen'], zona: 'wanchaq' },
            { nombre: 'cangrejo d piura', alias: ['cangrejo d piura', 'cangrejo de piura', 'cangrejodpiura', 'delivs cangrejodpiura'], zona: 'wanchaq' },
            { nombre: 'pizza aventura garcilaso', alias: ['pizza aventura', 'aventura', 'pizza aventura garcilazo', 'deliv pizza aventura'], zona: 'wanchaq' },
            { nombre: 'punto y coma', alias: ['punto y coma', 'punto y coma wanchaq', 'deliverys punto y coma'], zona: 'wanchaq' },
            { nombre: 'llatan anticuchos y parrillas', alias: ['llatan', 'llatan anticuchos', 'deliv llatan anticuchos'], zona: 'wanchaq' },
            { nombre: 'la andinita', alias: ['la andinita', 'andinita'], zona: 'wanchaq' },
            { nombre: 'librería pacha huáscar', alias: ['pacha', 'libreria pacha', 'pacha huascar'], zona: 'wanchaq' },
            { nombre: '🐔Deliv. Alameda Estación🐔', alias: ['🐔Deliv. Alameda Estación🐔', 'deliv alameda estacion', 'alameda estacion'], zona: 'wanchaq' },
            { nombre: '🐽Deliv. Manta y piedra Progreso🐽', alias: ['🐽Deliv. Manta y piedra Progreso🐽', 'deliv manta y piedra progreso', 'manta y piedra progreso', 'manta y piedra'], zona: 'wanchaq' },
            { nombre: '🫕 🥢🐉🥡Delivery chifa Yanantin Progreso 🫕', alias: ['🫕 🥢🐉🥡Delivery chifa Yanantin Progreso 🫕', 'delivery chifa yanantin progreso', 'chifa yanantin progreso', 'chifa yanantin'], zona: 'wanchaq' },
            { nombre: '🐔 Deliv. Roly La Cultura 🐔', alias: ['🐔 Deliv. Roly La Cultura 🐔', 'deliv roly la cultura', 'roly la cultura'], zona: 'wanchaq' },
            { nombre: '🍗🍟 🍗 Delivery Pollos Quillabamba San Borja 🍗🍟 🍗', alias: ['🍗🍟 🍗 Delivery Pollos Quillabamba San Borja 🍗🍟 🍗', 'delivery pollos quillabamba san borja', 'pollos quillabamba san borja', 'quillabamba san borja'], zona: 'wanchaq' },
            { nombre: '🦞Deliv. PezLimon Infancia🦞', alias: ['🦞Deliv. PezLimon Infancia🦞', 'deliv pezlimon infancia', 'pez limon infancia', 'pezlimon infancia'], zona: 'wanchaq' },
            { nombre: '🍕Delivery Leños pizzería 🍕', alias: ['🍕Delivery Leños pizzería 🍕', 'delivery lenos pizzeria', 'lenos pizzeria', 'leños pizzeria'], zona: 'wanchaq' },
            { nombre: '🍳Deliv. Chifa Rango 🍳', alias: ['🍳Deliv. Chifa Rango 🍳', 'deliv chifa rango', 'chifa rango'], zona: 'wanchaq' },

            // 🟪 MARCAVALLE
            { nombre: 'Deliveryscevicheria kelly', alias: ['Deliveryscevicheria kelly', 'deliveryscevicheria kelly', 'deliverys cevicheria kelly', 'cevicheria kelly'], zona: 'marcavalle' },
            { nombre: '🥞🥞Deliv. Madison/4 Estaciones🥞🥞', alias: ['🥞🥞Deliv. Madison/4 Estaciones🥞🥞', 'deliv madison 4 estaciones', 'madison 4 estaciones'], zona: 'marcavalle' },
            { nombre: '🌮Deliv. Tacos el Barril🌮', alias: ['🌮Deliv. Tacos el Barril🌮', 'deliv tacos el barril', 'tacos el barril'], zona: 'marcavalle' },
            { nombre: 'DELIVERYS RIO°DORADO', alias: ['DELIVERYS RIO°DORADO', 'deliverys rio dorado', 'delivery rio dorado', 'rio dorado'], zona: 'marcavalle' },
            { nombre: 'Deliv. Chifa Gran Dragón', alias: ['Deliv. Chifa Gran Dragón', 'deliv chifa gran dragon', 'chifa gran dragon'], zona: 'marcavalle' },
            { nombre: '🥩Delivery Tayta Fe🥩', alias: ['🥩Delivery Tayta Fe🥩', 'delivery tayta fe', 'tayta fe'], zona: 'marcavalle' },
            { nombre: 'Mocherito AV. Micaela Bastidas.', alias: ['Mocherito AV. Micaela Bastidas.', 'mocherito av micaela bastidas', 'mocherito micaela bastidas'], zona: 'marcavalle' },
            { nombre: 'DELIVERYS VALENTINA', alias: ['DELIVERYS VALENTINA', 'deliverys valentina', 'delivery valentina'], zona: 'marcavalle' },
            { nombre: '💊Dely. Farmacia Magistral💊', alias: ['💊Dely. Farmacia Magistral💊', 'dely farmacia magistral', 'farmacia magistral'], zona: 'marcavalle' },
            { nombre: 'carajito', alias: ['cara ajito', 'deliverys cara ajito', 'cevicheria carajito cusco'], zona: 'marcavalle' },
            { nombre: 'morimora', alias: ['morimora'], zona: 'marcavalle' },
            { nombre: 'DELIV. ALA QUE DELI', alias: ['deliv ala que deli', 'ala que deli', 'delivery ala que deli'], zona: 'marcavalle' },
            { nombre: 'Pollería Felipes', alias: ['deliv polleria felipes', 'polleria felipes', 'felipes'], zona: 'marcavalle' },
            { nombre: 'Delivery Akatsuka', alias: ['delivery akatsuka', 'akatsuka', 'deliverys akatsuka', '⭐🍱delivery akatsuka🍱⭐'], zona: 'marcavalle' },
            { nombre: 'DELIVERYS DE OLY', alias: ['deliverys de oly', 'delivery de oly', 'oly', 'deliv erys de oly'], zona: 'marcavalle' },
            { nombre: 'et-sushi marcavalle', alias: ['et sushi', 'et-sushi', 'et sushi marcavalle', 'et-sushi marcavalle'], zona: 'marcavalle' },
            { nombre: 'takibi sushi bar', alias: ['takibi', 'takibi sushi', 'takibi sushi bar', 'deliv takibi sushi bar'], zona: 'marcavalle' },
            { nombre: 'pecas de sol', alias: ['pecas de sol', 'pecas', 'deliverys pecas de sol'], zona: 'marcavalle' },
            { nombre: 'punto mar cevichería', alias: ['punto mar', 'punto mar cevicheria', 'cevicheria punto mar', 'deliv punto mar'], zona: 'marcavalle' },
            { nombre: 'bandejazos', alias: ['bandejazos', 'deliverys bandejazos', 'bandejazo'], zona: 'marcavalle' },
            { nombre: 'jaku sushi', alias: ['jaku', 'jaku sushi'], zona: 'marcavalle' },
            { nombre: 'pollería pikol santa mónica', alias: ['pikol santa monica', 'deliv pikol santa monica', 'pikol santa monica polleria'], zona: 'marcavalle' },
            { nombre: 'karitos', alias: ['karitos'], zona: 'marcavalle' },
            { nombre: 'taytas', alias: ['taytas', 'taytas pizzeria', 'deliv taytas pizzeria'], zona: 'marcavalle' },
            { nombre: 'qori sara', alias: ['qori sara', 'qorisara'], zona: 'marcavalle' },
            { nombre: '🍔 Deliv. El Carnivorón🍔', alias: ['🍔 Deliv. El Carnivorón🍔', 'mister carni voron', 'carni voron', 'el carnivoron'], zona: 'marcavalle' },
            { nombre: 'paloma imbis', alias: ['paloma imbis', 'paloma'], zona: 'marcavalle' },
            { nombre: 'florencia y fortunata', alias: ['florencia y fortunata'], zona: 'marcavalle' },
            { nombre: '🇮🇹🍕Deliverys BodegaItaliana🍕🇮🇹', alias: ['🇮🇹🍕Deliverys BodegaItaliana🍕🇮🇹', 'bodega italiana', 'bodegaitaliana'], zona: 'marcavalle' },
            { nombre: 'heladería freskito', alias: ['heladeria freskito', 'freskito'], zona: 'marcavalle' },
            { nombre: 'pizza car', alias: ['pizza car'], zona: 'marcavalle' },
            { nombre: '7 caldos', alias: ['7 caldos', 'siete caldos'], zona: 'marcavalle' },
            { nombre: 'taco kombi', alias: ['taco kombi', 'tacos kombi', 'deliverys taco kombi'], zona: 'marcavalle' },
            { nombre: '🎣Deliv. PezLimon Santa Ursula🎣', alias: ['🎣Deliv. PezLimon Santa Ursula🎣', 'pez limon', 'pez limon santa ursula', 'deliv pez limon'], zona: 'marcavalle' },
            { nombre: 'chifa kung food panda', alias: ['kung food panda', 'food panda', 'kung food', 'deliv kung food panda'], zona: 'marcavalle' },
            { nombre: 'Deliverys Sazon de Karo', alias: ['deliverys sazon de karo', 'delivery sazon de karo', 'sazon de karo', 'sazón de karo'], zona: 'marcavalle' },
            { nombre: '⭐DELIVERYS SANTA FE CAFE-BAR ☕', alias: ['⭐DELIVERYS SANTA FE CAFE-BAR ☕', 'deliverys santa fe cafe-bar', 'santa fe cafe bar', 'santa fe'], zona: 'marcavalle' },
            { nombre: 'LA GRAN FRUTA 🍇🍓🫐🍐🍎', alias: ['LA GRAN FRUTA 🍇🍓🫐🍐🍎', 'la gran fruta', 'gran fruta'], zona: 'marcavalle' },
            { nombre: 'Deliverys Bitute Piraña', alias: ['Deliverys Bitute Piraña', 'deliverys bitute piraña', 'bitute pirana', 'bitute piraña'], zona: 'marcavalle' },
            { nombre: '🦞Deliverys Donde Raul🦞', alias: ['🦞Deliverys Donde Raul🦞', 'deliverys donde raul', 'donde raul'], zona: 'marcavalle' },
            { nombre: '🐟Deliverys Diez Lucones🐟', alias: ['🐟Deliverys Diez Lucones🐟', 'deliverys diez lucones', 'diez lucones'], zona: 'marcavalle' },
            { nombre: '☕Deliv. La Basílica Marcavalle☕', alias: ['☕Deliv. La Basílica Marcavalle☕', 'deliv la basilica marcavalle', 'la basilica marcavalle', 'basilica marcavalle'], zona: 'marcavalle' },
            { nombre: '🦀Deliver. El Paisa Micaela', alias: ['🦀Deliver. El Paisa Micaela', 'deliver el paisa micaela', 'el paisa micaela', 'el paisa'], zona: 'marcavalle' },
            { nombre: 'Delivery Pastello 🍩 Marcavalle', alias: ['Delivery Pastello 🍩 Marcavalle', 'delivery pastello marcavalle', 'pastello marcavalle', 'pastello'], zona: 'marcavalle' },
            { nombre: '🐔Deliv. Marcus Santa Úrsula🐔', alias: ['🐔Deliv. Marcus Santa Úrsula🐔', 'deliv marcus santa ursula', 'marcus santa ursula'], zona: 'marcavalle' },
            { nombre: '🐽Deliv. Rico Chan. Micaela Bastidas🐽', alias: ['🐽Deliv. Rico Chan. Micaela Bastidas🐽', 'deliv rico chan micaela bastidas', 'rico chan micaela bastidas', 'rico chanchito micaela'], zona: 'marcavalle' },
            { nombre: 'Delivery Napolitana 🍕 Pizzeria', alias: ['Delivery Napolitana 🍕 Pizzeria', 'delivery napolitana pizzeria', 'napolitana pizzeria', 'napolitana'], zona: 'marcavalle' },
            { nombre: '🍱Deliverys Oni Cocina Nikkei🍱', alias: ['🍱Deliverys Oni Cocina Nikkei🍱', 'deliverys oni cocina nikkei', 'oni cocina nikkei', 'oni'], zona: 'marcavalle' },
            { nombre: 'Delivery Victor&victoria🥘', alias: ['Delivery Victor&victoria🥘', 'delivery victor&victoria', 'victor y victoria', 'victor&victoria'], zona: 'marcavalle' },
            { nombre: 'Chifa Villa Wo Delivery', alias: ['Chifa Villa Wo Delivery', 'chifa villa wo delivery', 'chifa villa wo', 'villa wo'], zona: 'marcavalle' },
            { nombre: 'Delivery - El Encanto 🎂', alias: ['Delivery - El Encanto 🎂', 'delivery el encanto', 'el encanto'], zona: 'marcavalle' },
            { nombre: 'Deliverys la limeñita', alias: ['Deliverys la limeñita', 'deliverys la limenita', 'deliverys la limeñita', 'la limeñita'], zona: 'marcavalle' },
            { nombre: '🧇Deliverys PinWafles🧇', alias: ['🧇Deliverys PinWafles🧇', 'deliverys pinwafles', 'pinwafles'], zona: 'marcavalle' },
            { nombre: '🍕Deliverys Pizza Saurio🍕', alias: ['🍕Deliverys Pizza Saurio🍕', 'deliverys pizza saurio', 'pizza saurio'], zona: 'marcavalle' },
            { nombre: '🍲Deliv. Mama Jama🍲', alias: ['🍲Deliv. Mama Jama🍲', 'deliv mama jama', 'mama jama'], zona: 'marcavalle' },
            { nombre: '⭐🍕Deliverys Kaprizzapizz🍕', alias: ['⭐🍕Deliverys Kaprizzapizz🍕', 'deliverys kaprizzapizz', 'kaprizzapizz'], zona: 'marcavalle' },
            { nombre: "Delivery Jacho'sBurger MP 🍔", alias: ["Delivery Jacho'sBurger MP 🍔", "delivery jacho'sburger mp", 'jachos burger mp', 'jachos burger'], zona: 'marcavalle' },
            { nombre: '🍔Deliverys Mr. Chillis🍔', alias: ['🍔Deliverys Mr. Chillis🍔', 'deliverys mr chillis', 'mr chillis'], zona: 'marcavalle' },

            // 🟨 SAN SEBASTIÁN
            { nombre: '⚓Deliv. Popeyes San Sebastián ⚓', alias: ['⚓Deliv. Popeyes San Sebastián ⚓', 'deliv popeyes san sebastian', 'popeyes san sebastian'], zona: 'sansebastian' },
            { nombre: '🐔Deliv. King Crispy santa rosa🐔', alias: ['🐔Deliv. King Crispy santa rosa🐔', 'deliv king crispy santa rosa', 'king crispy santa rosa', 'king crispy'], zona: 'sansebastian' },
            { nombre: '🐟Deliv. Barra Piurana🐟', alias: ['🐟Deliv. Barra Piurana🐟', 'deliv barra piurana', 'barra piurana'], zona: 'sansebastian' },
            { nombre: '🐟Deliv. Pezcado Restaurante 🐟', alias: ['🐟Deliv. Pezcado Restaurante 🐟', 'deliv pezcado restaurante', 'pezcado restaurante', 'pezcado'], zona: 'sansebastian' },
            { nombre: '🐆Deliv. Ya Vuelta Di san Sebastián 🐆', alias: ['🐆Deliv. Ya Vuelta Di san Sebastián 🐆', 'deliv ya vuelta di san sebastian', 'ya vuelta di san sebastian'], zona: 'sansebastian' },
            { nombre: 'Delivery Yaki House 🍣', alias: ['Delivery Yaki House 🍣', 'delivery yaki house', 'yaki house'], zona: 'sansebastian' },
            { nombre: 'mr sushi cusco', alias: ['mr sushi cusco', 'mr. sushi cusco', 'deliv mr sushi'], zona: 'sansebastian' },
            { nombre: 'maki mania', alias: ['maki mania', 'makimania', 'porton', 'paradero porton'], zona: 'sansebastian' },
            { nombre: 'wayqui', alias: ['wayqui san sebastian', 'huayqui'], zona: 'sansebastian' },
            { nombre: 'ichiban sushi', alias: ['ichiban', 'ichiban sushi'], zona: 'sansebastian' },
            { nombre: 'supermasa', alias: ['supermasa'], zona: 'sansebastian' },
            { nombre: 'las alicias', alias: ['las alicias', 'alicias'], zona: 'sansebastian' },
            { nombre: 'otera sushi', alias: ['otera sushi', 'otera'], zona: 'sansebastian' },
            { nombre: 'pizza wao', alias: ['pizza wao', 'wao'], zona: 'sansebastian' },
            { nombre: '🥘Deliverys QuintaDonLuis🥘', alias: ['🥘Deliverys QuintaDonLuis🥘', 'quinta peña don luis', 'quinta don luis', 'don luis'], zona: 'sansebastian' },
            { nombre: 'croocantpizzas', alias: ['croocantpizzas', 'croocant'], zona: 'sansebastian' },
            { nombre: 'katsu sushi', alias: ['katsu', 'katsu sushi', 'deliverys katsu sushi'], zona: 'sansebastian' },
            { nombre: 'DELIVERYS SOL DE MAYO', alias: ['deliverys sol de mayo', 'delivery sol de mayo', 'sol de mayo'], zona: 'sansebastian' },

            // 🟩 SAN JERÓNIMO / LARAPA
            { nombre: 'Larapa Deliv. Kame House 🍣 Larapa', alias: ['Larapa Deliv. Kame House 🍣 Larapa', 'larapa deliv kame house larapa', 'deliv kame house larapa', 'kame house larapa'], zona: 'sanjeronimo' },
            { nombre: '🍣Deliv. Oden sushi🍣', alias: ['🍣Deliv. Oden sushi🍣', 'deliv oden sushi', 'oden sushi'], zona: 'sanjeronimo' },
            { nombre: 'la avenida', alias: ['la avenida', 'avenida larapa', 'lav larapa', 'wde | lav larapa'], zona: 'sanjeronimo' },
            { nombre: 'pizza express larapa', alias: ['pizza express larapa', 'pizzeria express larapa', 'express larapa'], zona: 'sanjeronimo' },
            { nombre: 'el gallito adderly', alias: ['aderly', 'gallito adderly', 'nogales'], zona: 'sanjeronimo' },
            { nombre: 'the burguer box', alias: ['the burguer box', 'burguer box', 'burger box'], zona: 'sanjeronimo' },
            { nombre: 'pollería pikol cachimayo', alias: ['pikol cachimayo', 'polleria pikol cachimayo', 'deliv pikol cachimayo'], zona: 'sanjeronimo' },
            { nombre: '🍕Deliv. La Pronta Pizzería Larapa🍕', alias: ['🍕Deliv. La Pronta Pizzería Larapa🍕', 'deliv la pronta pizzeria larapa', 'la pronta pizzeria larapa', 'pronta larapa'], zona: 'sanjeronimo' },
            // ✈️ AEROPUERTO
            { nombre: 'marcus jorge chavez', alias: ['deliv marcus jorge chavez', 'marcus jorge chavez'], zona: 'aeropuerto' },
            { nombre: 'Delivery🏯 Ttio CHIFA YICHEN 🪷 Av. Perú', alias: ['Delivery🏯 Ttio CHIFA YICHEN 🪷 Av. Perú', 'ttio chifa yichen', 'delivery ttio chifa yichen', 'chifa yichen av peru'], zona: 'aeropuerto' },
            { nombre: '🍮Deliv. Arte Pastel🍮', alias: ['🍮Deliv. Arte Pastel🍮', 'deliv arte pastel', 'arte pastel'], zona: 'aeropuerto' },
            { nombre: 'marchello', alias: ['delivery marchello', 'marchello'], zona: 'aeropuerto' },
            { nombre: 'fiorentino', alias: ['fiorentino'], zona: 'aeropuerto' },
            { nombre: '⭐🐔Deliverys EmilyShulan🐔', alias: ['⭐🐔Deliverys EmilyShulan🐔', 'emily', 'shulans', 'emilyshulan'], zona: 'aeropuerto' },
            { nombre: 'el buen sabor', alias: ['el buen sabor', 'deliv el buen sabor', 'buen sabor'], zona: 'aeropuerto' },
            { nombre: 'delivery giaco', alias: ['delivery giaco', 'giaco pizza', 'giaco'], zona: 'aeropuerto' },
            { nombre: 'la mostra', alias: ['la mostra', 'deliv la mostra', 'mostra'], zona: 'aeropuerto' },
            { nombre: 'roly manuel prado', alias: ['roly manuel prado', 'manuel prado'], zona: 'aeropuerto' },
            { nombre: 'wayqui express', alias: ['wayqui express', 'wayqui express pizzeria'], zona: 'aeropuerto' },
            { nombre: 'ricochanchito', alias: ['ricochanchito', 'rico chanchito'], zona: 'aeropuerto' },
            { nombre: 'punto fit molino', alias: ['punto fit molino', 'punto fit el molino'], zona: 'aeropuerto' },
            { nombre: 'tomasa tito', alias: ['tomasa tito', 'tomasa'], zona: 'aeropuerto' },
            { nombre: 'nonna dioni pizzeria', alias: ['nonna dioni', 'dioni'], zona: 'aeropuerto' },
            { nombre: 'chifa baozi', alias: ['baozi', 'chifa baozi'], zona: 'aeropuerto' },
            { nombre: 'Delivery Linaje 33', alias: ['delivery linaje 33', 'linaje 33'], zona: 'aeropuerto' },
            { nombre: 'DELIVERYS VENPERU', alias: ['DELIVERYS VENPERU', 'deliverys venperu', 'venperu'], zona: 'aeropuerto' },
            { nombre: '⛩️Deliv. 5 hermanos Ayar⛩️', alias: ['⛩️Deliv. 5 hermanos Ayar⛩️', 'deliv 5 hermanos ayar', '5 hermanos ayar', 'cinco hermanos ayar'], zona: 'aeropuerto' },
            { nombre: '🐔Deliverys del corral velazco🐔', alias: ['🐔Deliverys del corral velazco🐔', 'deliverys del corral velazco', 'del corral velazco', 'corral velazco'], zona: 'aeropuerto' },
            { nombre: '🦞Deliv. Cevi PezLimon Ttio🦞', alias: ['🦞Deliv. Cevi PezLimon Ttio🦞', 'deliv cevi pezlimon ttio', 'cevi pezlimon ttio', 'pez limon ttio'], zona: 'aeropuerto' },
            { nombre: '🐟Deli Diez Lucones TTIO🍲', alias: ['🐟Deli Diez Lucones TTIO🍲', 'deli diez lucones ttio', 'diez lucones ttio'], zona: 'aeropuerto' },
            { nombre: 'Delivery Agueda Ttio', alias: ['Delivery Agueda Ttio', 'delivery agueda ttio', 'agueda ttio'], zona: 'aeropuerto' },
            { nombre: '🍕Deliv. Del Tío Al🍕', alias: ['🍕Deliv. Del Tío Al🍕', 'deliv del tio al', 'del tio al', 'del tío al'], zona: 'aeropuerto' },
        ];
        // ==========================================
    // 🔎 ÍNDICE GLOBAL DE TÉRMINOS (nuevo)
    // ==========================================
    const TERMINOS_LOCALES = (() => {
        const lista = [];
        for (const local of LOCALES) {
            const vistos = new Set();
            for (const b of [local.nombre, ...local.alias]) {
                const t = limpiarTexto(b);
                if (!t || t.length < 3 || vistos.has(t)) continue;
                vistos.add(t);
                lista.push({ local, termino: t, regex: new RegExp(`(^| )${t}( |$)`) });
            }
        }
        // Descarta términos ambiguos: los que están contenidos dentro de un término
        // más largo de OTRO local (ej. 'sushi cusco' dentro de 'sushi cusco wayki').
        return lista.filter(a => !lista.some(b =>
            b.local !== a.local && b.termino !== a.termino && a.regex.test(b.termino)
        ));
    })();

    function buscarLocalesEnTexto(textoLimpio) {
        if (!textoLimpio) return [];
        const aciertos = TERMINOS_LOCALES.filter(x => x.regex.test(textoLimpio));
        // Si un acierto está contenido en otro más largo, se queda el más largo
        const finales = aciertos.filter(a => !aciertos.some(b =>
            b !== a && b.termino !== a.termino && a.regex.test(b.termino)
        ));
        return [...new Set(finales.map(x => x.local))];
    }

    // ==========================================
    // 🛠️ FUNCIONES AUXILIARES
    // ==========================================
    function limpiarTexto(str) {
        if (!str) return "";
        return str.toString()
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "") 
            .replace(/[^\w\s]/gi, ' ')        
            .replace(/\s+/g, ' ')
            .trim();
    }
    function limpiarTextoConEmojis(str) {
        if (!str) return "";
        return str.toString().toLowerCase().trim();
    }

    function desempacarMensaje(m) {
        let msg = m.message;
        if (!msg) return null;
        
        if (msg.editedMessage) {
            msg = msg.editedMessage.message?.protocolMessage?.editedMessage || msg.editedMessage.message;
            if (!msg) return null;
        }
        
        if (msg.stickerMessage || msg.reactionMessage || msg.pollCreationMessage) return null;

        while (msg.ephemeralMessage || msg.viewOnceMessage || msg.viewOnceMessageV2 || msg.viewOnceMessageV2Extension || msg.documentWithCaptionMessage) {
            if (msg.ephemeralMessage) msg = msg.ephemeralMessage.message;
            else if (msg.viewOnceMessage) msg = msg.viewOnceMessage.message;
            else if (msg.viewOnceMessageV2) msg = msg.viewOnceMessageV2.message;
            else if (msg.viewOnceMessageV2Extension) msg = msg.viewOnceMessageV2Extension.message;
            else if (msg.documentWithCaptionMessage) msg = msg.documentWithCaptionMessage.message;
        }
        return msg;
    }

    function extraerTextoMensaje(msgReal) {
        if (!msgReal) return "";
        return (msgReal.conversation || 
                msgReal.extendedTextMessage?.text || 
                msgReal.imageMessage?.caption || 
                msgReal.documentMessage?.caption || 
                msgReal.videoMessage?.caption || "").trim();
    }

    function obtenerPuntuacionComanda(texto) {
        const t = limpiarTexto(texto);

        const patrones = [
            /\bcliente\b/,
            /\bcuenta\b/,
            /\btotal\b/,
            /\bmetodo de pago\b/,
            /\bdireccion\b/,
            /\breferencia\b/,
            /\bpedido\b/,
            /\bdelivery\b/,
            /\bproductos?\b/,
            /\borden\b/,
            /\befectivo\b/,
            /\bcobrar\b/,
            /\bboleta\b/,
            /\bfactura\b/,
            /\bs\/\s*\d/,
            /\b9\d{8}\b/
        ];

        return patrones.reduce(
            (suma, patron) => suma + (patron.test(t) ? 1 : 0),
            0
        );
    }
        function esComandaLegible(texto) {
        const t = limpiarTexto(texto);
        if (!t) return false;

        const puntos = obtenerPuntuacionComanda(t);
        const tieneTelefono = /\b9\d{8}\b/.test(t);
        const tieneCampos =
            /\b(cliente|cuenta|total|direccion|pedido|delivery|boleta|factura|productos?|orden)\b/.test(t);

        return puntos >= 3 ||
            (puntos >= 2 && (tieneTelefono || tieneCampos));
    }

    function esEsenciaDePedido(texto, msgReal) {

    if (esEnlaceUbicacion(texto)) return true;

    const t = limpiarTexto(texto);

        if (msgReal?.locationMessage ||
            msgReal?.liveLocationMessage) {
            return true;
        }

        if (!t) return false;

        if (pareceMapa(t)) return true;

        if (msgReal?.imageMessage ||
        msgReal?.documentMessage) {

        if (esVoucherPago(t)) return false;
        if (esComandaLegible(t)) return true;

        return false;
    }

        return esComandaLegible(t);
    }

    function esVoucherPago(texto) {
        const t = limpiarTexto(texto);
        if (!t) return false;

        const frasesVoucher = [
            'constancia de pago',
            'comprobante de pago',
            'operacion exitosa',
            'transferencia exitosa',
            'pago exitoso',
            'pago realizado',
            'pago recibido',
            'monto transferido',
            'yapeaste',
            'enviaste dinero',
            'dinero enviado',
            'transaccion exitosa',
            'compra aprobada',
            'operacion aprobada',
            'transaccion aprobada',
            'pago con tarjeta',
            'compra realizada',
            'pago confirmado',
            'transferencia realizada'
        ];

        if (frasesVoucher.some(frase => t.includes(frase))) {
            return true;
        }

        const marcaPago =
            /\b(yape|plin|bcp|bbva|interbank|izipay|niubiz|visa|mastercard)\b/.test(t);

        const tieneDatosPedido =
            /\b(cliente|direccion|pedido|delivery|productos?|orden)\b/.test(t);

        if (!marcaPago || tieneDatosPedido) {
            return false;
        }

        const senalesTransaccion = [
            /\boperacion\b/,
            /\btransaccion\b/,
            /\bdestinatario\b/,
            /\bremitente\b/,
            /\btransferencia\b/,
            /\benviado\b/,
            /\bcodigo\b/,
            /\bimporte\b/,
            /\bmonto\b/,
            /\baprobada\b/,
            /\baprobado\b/,
            /\btarjeta\b/
        ].filter(patron => patron.test(t)).length;

        return senalesTransaccion >= 2;
    }

    // ==========================================
    // 🌍 DETECTOR DE ENLACES DE UBICACIÓN
    // ==========================================
    function esEnlaceUbicacion(texto) {
        if (!texto) return false;

        const enlaces = texto.match(/https?:\/\/[^\s<>"']+/gi) || [];

        return enlaces.some(enlace => {
            try {
                const url = new URL(enlace);
                const host = url.hostname.toLowerCase();
                const ruta = url.pathname;

                if (url.protocol !== 'https:' &&
                    url.protocol !== 'http:') return false;

                // Google Maps - enlaces cortos
                if (host === 'maps.app.goo.gl') {
                    return /^\/[a-zA-Z0-9]+\/?$/.test(ruta);
                }

                if (host === 'goo.gl') {
                    return /^\/maps\/[a-zA-Z0-9]+\/?$/.test(ruta);
                }

                // Google Maps - enlaces completos
                if ([
                    'google.com',
                    'www.google.com',
                    'google.com.pe',
                    'www.google.com.pe',
                    'maps.google.com',
                    'maps.google.com.pe'
                ].includes(host)) {
                    return /^\/maps(?:\/|$)/.test(ruta) ||
                        (host.startsWith('maps.google.') &&
                        (url.searchParams.has('q') ||
                         url.searchParams.has('ll')));
                }

                // Waze
                if (host === 'waze.com' ||
                    host === 'www.waze.com') {
                    return url.searchParams.has('ll') ||
                           url.searchParams.has('q') ||
                           url.searchParams.has('place');
                }

                // Apple Maps
                if (host === 'maps.apple.com') {
                    return url.searchParams.has('ll') ||
                           url.searchParams.has('q') ||
                           url.searchParams.has('address') ||
                           ruta.startsWith('/place');
                }

                // OpenStreetMap
                if (host === 'openstreetmap.org' ||
                    host === 'www.openstreetmap.org') {
                    return /^\/(node|way|relation)\/\d+/.test(ruta) ||
                           url.hash.startsWith('#map=') ||
                           (url.searchParams.has('mlat') &&
                            url.searchParams.has('mlon'));
                }

                return false;

            } catch {
                return false;
            }
        });
    }

    function pareceMapa(texto) {
        const t = limpiarTexto(texto);

        if (!t) return false;

        if (/maps\.app\.goo\.gl|goo\.gl\/maps|google maps|maps\.google/.test(t)) {
            return true;
        }

        const indicadores = [
            /\bavenida\b/,
            /\bav\b/,
            /\bcalle\b/,
            /\bjiron\b/,
            /\bjr\b/,
            /\bcostanera\b/,
            /\basoc\b/,
            /\burb\b/,
            /\bsector\b/,
            /\bcoordenadas\b/
        ];

        const cantidad = indicadores.reduce(
            (suma, patron) => suma + (patron.test(t) ? 1 : 0),
            0
        );

        return cantidad >= 2 && !esComandaLegible(t);
    }

    async function extraerTextoOCR(msgOriginal, mensajeReal, sock) {
        if (!createWorkerOCR || typeof downloadMediaMessage !== 'function') {
            return '';
        }

        const esImagen = Boolean(mensajeReal?.imageMessage);

        const esDocumentoImagen = Boolean(
            mensajeReal?.documentMessage &&
            /^image\//i.test(mensajeReal.documentMessage.mimetype || '')
        );

        if (!esImagen && !esDocumentoImagen) {
            return '';
        }

        try {
            if (!workerOCRPromise) {
                workerOCRPromise = createWorkerOCR(
                    'spa+eng',
                    1,
                    { logger: () => {} }
                ).catch(error => {
                    workerOCRPromise = null;
                    throw error;
                });
            }

            const worker = await workerOCRPromise;

            const buffer = await downloadMediaMessage(
                msgOriginal,
                'buffer',
                {},
                {
                    logger: pino({ level: 'silent' }),
                    reuploadRequest: sock.updateMediaMessage
                }
            );

            if (!buffer || !Buffer.isBuffer(buffer)) {
                return '';
            }

            const resultado = await worker.recognize(buffer);

            return (resultado?.data?.text || '').trim();

        } catch (error) {
            console.error(
                'Error al leer la comanda con OCR:',
                error.message || error
            );

            return '';
        }
    }

    function detectarLocalPorZona(texto, zonaFiltro, nombreGrupo, msgReal) {
        if (!esEsenciaDePedido(texto, msgReal)) return null;

        const localesGrupo = buscarLocalesEnTexto(
            limpiarTexto(nombreGrupo)
        );

        if (localesGrupo.length !== 1) return null;

        const local = localesGrupo[0];


        if (modoTodos !== true) {
            if (!zonaFiltro || local.zona !== zonaFiltro) {
                return null;
            }
        }

        return local;
    }

    // 🚀 NÚCLEO PRINCIPAL

let pidiendoCodigo = false;

    async function iniciarBot() {
        const { state, saveCreds } = await useMultiFileAuthState('sesion_baileys_v5');
        const { version } = await fetchLatestBaileysVersion();
        
        const sock = makeWASocket({
            version,
            logger: pino({ level: 'silent' }),
            auth: state,
            printQRInTerminal: false,
            browser: ['Ubuntu', 'Chrome', '20.0.04'],
            syncFullHistory: false,
            markOnlineOnConnect: true,
            connectTimeoutMs: 60000,
            defaultQueryTimeoutMs: undefined
        });

        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect, qr } = update;

            if (qr && !sock.authState.creds.registered && !pidiendoCodigo) {
                pidiendoCodigo = true;
                try {
                    const code = await sock.requestPairingCode(MI_NUMERO_LIMPIO);
                    console.log('==============================================');
                    console.log('🔑 CÓDIGO DE VINCULACIÓN RADAR CUSCO:', code);
                    console.log('==============================================');
                } catch (err) {
                    pidiendoCodigo = false;
                    console.error('Error al solicitar código de vinculación:', err.message);
                }
            }

            if (connection === 'close') {
                pidiendoCodigo = false;
                const statusCode = (lastDisconnect?.error instanceof Boom)
                    ? lastDisconnect.error.output?.statusCode
                    : 0;
                const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

                if (shouldReconnect) {
                    setTimeout(iniciarBot, 5000);
                }
            } else if (connection === 'open') {
                pidiendoCodigo = false;
                console.clear();

                const zonaActivaNombre = modoTodos ? 'TODOS' : (ZONAS_CONFIG[zonaPrioritaria]?.nombre || 'ZONA');

                console.log('==============================================');
                console.log('✅ RADAR CUSCO - OPERATIVO Y VINCULADO');
                console.log(`🎯 Zona Activa: ${zonaActivaNombre}`);
                console.log('==============================================\n');
            }
        }); 
        sock.ev.on('messages.upsert', async (m) => {
            if (m.type !== 'notify') return;
            
            for (const msg of m.messages) {
                if (!msg.message) continue;
                
            const jid = msg.key.remoteJid;
                const deMi = msg.key.fromMe;
                const msgId = msg.key.id;
                const esGrupo = jid.endsWith('@g.us');
                const ahora = Date.now();

                if (mensajesProcesados.has(msgId)) continue;
                mensajesProcesados.add(msgId); 

                const mensajeReal = desempacarMensaje(msg);
                if (!mensajeReal) continue;

            let nombreGrupoTemp = nombresGruposCache.get(jid) || '';

    if (!nombreGrupoTemp && esGrupo) {
        try {
            const meta = await sock.groupMetadata(jid);
            nombreGrupoTemp = meta?.subject || '';

            if (nombreGrupoTemp) {
                nombresGruposCache.set(jid, nombreGrupoTemp);
            }
        } catch (error) {
            console.error('Error obteniendo nombre del grupo:', error.message);
        }
    }

                if (GRUPOS_EXCLUIDOS.some(ex => limpiarTextoConEmojis(nombreGrupoTemp) === limpiarTextoConEmojis(ex))) continue;

                const textoBruto = extraerTextoMensaje(mensajeReal);
                const textoLimpio = limpiarTexto(textoBruto);

                // 1. COMANDOS PRIVADOS
                const esMiChatPrivado = !esGrupo && (deMi || jid.includes(MI_NUMERO_LIMPIO));

                if (esMiChatPrivado) {
                    if (textoLimpio === 'wanchaq') {
                        zonaPrioritaria = 'wanchaq'; modoTodos = false; 
                        generacionEstadoBot++;
                        await sock.sendMessage(jid, { text: 'ire a wanchaq' });
                        continue;
                    }
                    else if (textoLimpio === 'marcavalle' || textoLimpio === 'marca' || textoLimpio === 'magisterio') {
                        zonaPrioritaria = 'marcavalle'; modoTodos = false; 
                        generacionEstadoBot++;
                        await sock.sendMessage(jid, { text: 'camino a marcavalle' });
                        continue;
                    }
                    
                    else if (textoLimpio === 'sansebastian' || textoLimpio === 'sebas' || textoLimpio === 'cultura') {
                        zonaPrioritaria = 'sansebastian'; modoTodos = false; 
                        generacionEstadoBot++;
                        await sock.sendMessage(jid, { text: 'En sansebas' });
                        continue;
                    }
                    else if (textoLimpio === 'centro') {
                        zonaPrioritaria = 'centro'; modoTodos = false; 
                        generacionEstadoBot++;
                        await sock.sendMessage(jid, { text: 'camino al centro' });
                        continue;
                    }
                    else if (textoLimpio === 'sanjeronimo' || textoLimpio === 'larapa' || textoLimpio === 'jero') {
                        zonaPrioritaria = 'sanjeronimo'; modoTodos = false; 
                        generacionEstadoBot++;
                        await sock.sendMessage(jid, { text: ' Estoy bajando' });
                        continue;
                    }
                    else if (textoLimpio === 'aeropuerto' || textoLimpio === 'aero') {
                        zonaPrioritaria = 'aeropuerto'; modoTodos = false; 
                        generacionEstadoBot++;
                        await sock.sendMessage(jid, { text: 'camino para el aeropuerto' });
                        continue;
                    }
                    else if (/^(libre )?(zona )?(coyasullo|collasuyo)$/.test(textoLimpio)) {
    zonaPrioritaria = 'coyasullo';
    modoTodos = false;
    if (textoLimpio.startsWith('libre ')) botActivo = true;
    generacionEstadoBot++;

    await sock.sendMessage(jid, {
        text: botActivo
            ? '🟧 Activo en Coyasullo'
            : '🟧 Coyasullo en pausa. Escribe libre para activar.'
    });
    continue;
}
                    else if (textoLimpio === 'todos') {
                        modoTodos = true;
                        generacionEstadoBot++;
                        await sock.sendMessage(jid, { text: 'estare por todos lados' });
                        continue;
                    }
                    else if (textoLimpio === 'ocupado' || textoLimpio === 'pausa') {
                        botActivo = false;
                        generacionEstadoBot++;
                        await sock.sendMessage(jid, { text: 'un breck' });
                        continue;
                    }
                    else if (textoLimpio === 'libre' || textoLimpio === 'activo') {
                        botActivo = true;
                        generacionEstadoBot++;
                        const nombreZonaConfirmacion = modoTodos ? 'estare por todos lados' : ZONAS_CONFIG[zonaPrioritaria]?.nombre;
                        await sock.sendMessage(jid, { text: `free en  ${nombreZonaConfirmacion}` });
                        continue;
                    }
                    else if (textoLimpio === 'estado' || textoLimpio === 'status') {
                        const zonaObj = modoTodos ? ZONAS_CONFIG['todos'] : (ZONAS_CONFIG[zonaPrioritaria] || ZONAS_CONFIG['todos']);
                        const estadoTexto = `📊 *ESTADO DEL RADAR*\nEstado: ${botActivo ? 'Estoy volando' : 'un momento'}\nModo: ${modoTodos ? 'estare por todos lados' : 'solo en esta calle'}\nZona actual: ${zonaObj.icono} ${zonaObj.nombre}`;
                        await sock.sendMessage(jid, { text: estadoTexto });
                        continue;
                    }
                }

                // 2. REGISTRAR SI ESCRIBES "YO" MANUALMENTE EN UN GRUPO
                if (esGrupo && deMi) {
                    if (textoLimpio === 'yo' || textoLimpio.startsWith('yo ')) {
                        ultimasRespuestasGrupo.set(jid, ahora);
                    }
                    continue;
                }

                // 3. EVITAR RESPONDER A TUS PROPIOS MENSAJES O MENSAJES FUERA DE GRUPOS
                if (!botActivo || deMi || !esGrupo) continue;
                const generacionAlIniciar = generacionEstadoBot;

                // 🔒 BLOQUEO INMEDIATO PREVIO
                if (bloqueosGrupo.get(jid)) continue;

                const ultimoEnvio = ultimasRespuestasGrupo.get(jid) || 0;
                if (ahora - ultimoEnvio < 180000) {
                    continue;
                }

            // EVALUACIÓN Y RESPUESTA EN GRUPOS
                const nombreGrupo = nombreGrupoTemp || nombresGruposCache.get(jid) || '';
                if (!nombreGrupo && jid.endsWith('@g.us')) {
                    // Pide los datos al servidor en segundo plano sin congelar la respuesta del bot
                    sock.groupMetadata(jid)
                        .then(meta => {
                            if (meta?.subject) nombresGruposCache.set(jid, meta.subject);
                        })
                        .catch(() => {});
                }

                // Detecta el local de inmediato (si el nombre aún no cargó, pasa '' sin trabarse)
                const textoOCR = await extraerTextoOCR(msg, mensajeReal, sock);
                if (!botActivo || generacionAlIniciar !== generacionEstadoBot) {
        continue;
    }

    const textoParaDetectar = [
        textoBruto,
        textoOCR
    ].filter(Boolean).join('\n').trim();

    const localDetectado = detectarLocalPorZona(
        textoParaDetectar,
        zonaPrioritaria,
        nombreGrupo,
        mensajeReal
    );
                if (localDetectado && (modoTodos || localDetectado.zona === zonaPrioritaria)) {
                    const emisor = msg.key.participant || jid;
                    const claveEmisor = `${jid}_${emisor}`;
                    
                    // 🔍 ESTRUCTURA DEL MENSAJE ACTUAL
                    const esUbicacion = Boolean(mensajeReal.locationMessage || mensajeReal.liveLocationMessage);
                    const esTexto = Boolean(mensajeReal.conversation || mensajeReal.extendedTextMessage);

                    // 🔍 REGISTRO PREVIO DEL EMISOR
                    const registroPrevio = ultimasRespuestasEmisor.get(claveEmisor);

                    if (registroPrevio) {
                        const tiempoTranscurrido = ahora - registroPrevio.timestamp;

                        // Si el mismo restaurante vuelve a mandar un mensaje en menos de 12 segundos...
                        if (tiempoTranscurrido < 12000) {
                            // Caso 1: Ya respondimos a su Ubicación y ahora manda el Texto del mismo pedido -> OMITIR
                            if (registroPrevio.esUbicacion && esTexto) {
                                continue;
                            }
                            // Caso 2: Ya respondimos a su Texto y ahora manda la Ubicación del mismo pedido -> OMITIR
                            if (registroPrevio.esTexto && esUbicacion) {
                                continue;
                            }
                            // Caso 3: Es exactamente el mismo tipo de mensaje duplicado en ráfaga -> OMITIR
                            if (registroPrevio.esUbicacion === esUbicacion && registroPrevio.esTexto === esTexto) {
                                continue;
                            }
                        }
                    }

                    // 🔒 ACTIVACIÓN DE CANDADO SÍNCRONO
                    if (!botActivo || generacionAlIniciar !== generacionEstadoBot) {
        continue;
    }
                    bloqueosGrupo.set(jid, true);

                    // Guardamos el tiempo de grupo y los datos estructurados por emisor
                    ultimasRespuestasGrupo.set(jid, ahora);
                    ultimasRespuestasEmisor.set(claveEmisor, {
                        timestamp: ahora,
                        esUbicacion: esUbicacion,
                        esTexto: esTexto
                    });

                    try {
                        await sock.sendMessage(jid, { text: 'Yo' });
                        if (!botActivo || generacionAlIniciar !== generacionEstadoBot) {
        continue;
    }

                        const miJidDestino = MI_JID;
                        const textoZonaAviso = ZONAS_CONFIG[localDetectado.zona]?.nombre || localDetectado.zona.toUpperCase();
                        const aviso = `🎯 *PEDIDO GANADO* Atento\n Local: Ire a ${localDetectado.nombre.toUpperCase()} Zona: esta calle es ${textoZonaAviso}`;
                        await sock.sendMessage(miJidDestino, { text: aviso });

                    } catch (err) {
                        console.error('Error al responder:', err);
                    } finally {
                        // Libera el candado del grupo inmediatamente (1.5 segundos) para no bloquear a OTROS restaurantes
                        setTimeout(() => {
                            bloqueosGrupo.delete(jid);
                        }, 1500);
                    }
                }
            }
        });
    }
    if (process.env.RADAR_TEST === '1') {
        const txt = (t) => ({ conversation: t });
        const ficha = (n) => `Pedido ${n}\nCliente: Juan 987654321\nDirección: Av Cultura 123\nTotal s/ 45 efectivo`;
        const casos = [
            ['1  centro + Sushi Cusco Wayki', 'centro', false, txt(ficha('Sushi Cusco Wayki')), '', null],
            ['5b ubicación sola, con grupo Limbus', 'centro', false, { locationMessage: {} }, 'Limbus Delivery', 'limbus'],     
            ['11 sansebastian + Wayki (centro)', 'sansebastian', false, txt(ficha('Sushi Cusco Wayki')), '', null],
            ['12 pedido Giaco + grupo Limbus, centro', 'centro', false, txt(ficha('Delivery Giaco')), 'Limbus Delivery', 'limbus'],
            ['12b pedido Giaco + grupo Limbus, aeropuerto', 'aeropuerto', false, txt(ficha('Delivery Giaco')), 'Limbus Delivery', null],
            ['12c pedido Limbus + grupo Giaco, aeropuerto', 'aeropuerto', false, txt(ficha('Limbus')), 'Delivery Giaco', 'delivery giaco'],
            ['13 texto Giaco citando ubicación, centro', 'centro', false, { extendedTextMessage: { text: ficha('Delivery Giaco'), contextInfo: { quotedMessage: { locationMessage: {} } } } }, '', null],
            ['14 todos + Giaco + grupo Limbus', 'centro', true, txt(ficha('Delivery Giaco')), 'Limbus Delivery', 'limbus'],
            ['1  centro + Sushi Cusco Wayki', 'centro', false, txt(ficha('Sushi Cusco Wayki')), '', null],
            ['2  centro + Delivery Giaco',      'centro',       false, txt(ficha('Delivery Giaco')),    '',  null],
            ['3  sanjeronimo + Mr Sushi Cusco', 'sanjeronimo',  false, txt(ficha('Mr Sushi Cusco')),    '',  null],
            ['4 sanjeronimo + Pikol Cachimayo', 'sanjeronimo', false, { locationMessage: {} }, '🐔Deliv. Pikol Cachimayo🐔', 'pollería pikol cachimayo'],
            ['5  centro + ubicación sola',      'centro',       false, { locationMessage: { degreesLatitude: -13.5, degreesLongitude: -71.9 } }, '', null],
            ['6  centro + local desconocido',   'centro',       false, txt(ficha('Pizzería Los Tres Chanchitos')), '', null],
            ['7  nombre solo en el grupo', 'centro', false, txt(ficha('')), 'Limbus Delivery', 'limbus'],       
            ['8  palabras genéricas',           'centro',       false, txt('Pedido delivery pollería sushi ubicación dirección cliente 987654321'), '', null],
            ['9a todos + desconocido',          'centro',       true,  txt(ficha('Local Inventado')),   '',  null],
            ['9b todos + Giaco', 'centro', true, txt(ficha('Delivery Giaco')), '', null],
        ];
        
        let pruebasFallidas = 0;
        let pruebasAprobadas = 0;

        for (const [nombre, zona, todos, msg, grupo, esperado] of casos) {
            try {
                modoTodos = todos;

                const r = detectarLocalPorZona(
                    extraerTextoMensaje(msg),
                    zona,
                    grupo,
                    msg
                );

                const obtenido = r ? r.nombre : null;
                const correcto = obtenido === esperado;

                if (correcto) {
                    pruebasAprobadas++;
                    console.log(`✅ PASS: ${nombre} -> ${obtenido}`);
                } else {
                    pruebasFallidas++;
                    console.error(
                        `❌ FAIL: ${nombre} | Esperado: ${esperado} | Obtenido: ${obtenido}`
                    );
                }
            } catch (error) {
                pruebasFallidas++;
                console.error(`❌ ERROR: ${nombre}`, error);
            }
        }

        console.log('\n========== RESUMEN RADAR TEST ==========');
        console.log(`✅ Aprobadas: ${pruebasAprobadas}`);
        console.log(`❌ Fallidas: ${pruebasFallidas}`);
        console.log('========================================');

        process.exit(pruebasFallidas > 0 ? 1 : 0);

    }
    iniciarBot();