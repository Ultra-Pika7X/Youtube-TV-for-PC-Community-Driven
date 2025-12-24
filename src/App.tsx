import React from 'react';

function App() {
    const handleDownload = async () => {
        try {
            // @ts-ignore
            const result = await window.electronAPI.downloadVideo();
            console.log('Download started:', result);
            alert('Download started! Check your specific download folder.');
        } catch (e) {
            alert('Error: ' + e);
        }
    };

    return (
        <div className="overlay">
            <button onClick={handleDownload} style={{
                background: 'red',
                color: 'white',
                border: 'none',
                padding: '10px 20px',
                borderRadius: '5px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '16px'
            }}>
                Download
            </button>
        </div>
    );
}

export default App;
