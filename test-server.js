const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer((req, res) => {
    console.log(`Request: ${req.method} ${req.url}`);
    
    if (req.url === '/' || req.url === '/index.html') {
        // Serve a simple HTML page
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Skill Gap Analyzer - Test Server</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 40px; background: #f8f9fa; }
                    .container { max-width: 800px; margin: 0 auto; background: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
                    h1 { color: #0066cc; text-align: center; }
                    .status { background: #d4edda; color: #155724; padding: 15px; border-radius: 5px; margin: 20px 0; }
                    .button { background: #007bff; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer; margin: 10px; }
                    .button:hover { background: #0056b3; }
                </style>
            </head>
            <body>
                <div class="container">
                    <h1>🎯 Skill Gap Analyzer</h1>
                    <div class="status">
                        ✅ Test server is running successfully on port 4004!
                    </div>
                    <p>This is a test server to verify that the application can run on localhost:4004.</p>
                    <p>The actual CAP application should be started with the CDS framework.</p>
                    <button class="button" onclick="window.location.reload()">Refresh Page</button>
                    <button class="button" onclick="alert('Test server is working!')">Test Button</button>
                </div>
            </body>
            </html>
        `);
    } else {
        res.writeHead(404, { 'Content-Type': 'text/html' });
        res.end('<h1>404 - Page Not Found</h1>');
    }
});

const PORT = 4004;
server.listen(PORT, () => {
    console.log(`Test server running at http://localhost:${PORT}`);
    console.log('Press Ctrl+C to stop the server');
});
