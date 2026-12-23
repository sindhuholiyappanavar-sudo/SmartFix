
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { Count } from '../ui.jsx';

export default function Home() {
  const { user } = useApp();
  const nav = useNavigate();

  const [stats, setStats] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [msg, setMsg] = useState('');

  const scanner = useRef(null);
  const cells = useMemo(
    () => Array.from({ length: 169 }, () => [
      Math.random() > 0.5,
      (Math.random() * 3).toFixed(2)
    ]),
    []
  );

  useEffect(() => {
    api('/stats').then(setStats).catch(() => {});
    api('/rooms').then(setRooms).catch(() => {});
  }, []);

  function go(text) {
    try {
      const u = new URL(text);

      if (
        u.origin === window.location.origin &&
        u.pathname.startsWith('/raise/')
      ) {
        nav(u.pathname);
        return;
      }
    } catch {}

    nav('/raise/' + encodeURIComponent(text));
  }

  useEffect(() => {
    if (!scanning) return;

    let active = true;
    let qr = null;

    async function startScanner() {
      try {
        qr = new Html5Qrcode('reader');
        scanner.current = qr;

        const cameras = await Html5Qrcode.getCameras();

        if (!active) return;

        if (!cameras || cameras.length === 0) {
          throw new Error('No camera found.');
        }

        const backCamera = cameras.find(camera =>
          /back|rear|environment/i.test(camera.label)
        );

        const cameraId = backCamera
          ? backCamera.id
          : cameras[0].id;

        await qr.start(
          cameraId,
          {
            fps: 15,
            qrbox: (width, height) => {
              const size = Math.floor(
                Math.min(width, height) * 0.75
              );

              return {
                width: size,
                height: size
              };
            },
            aspectRatio: 1
          },
          async (decodedText) => {
            if (!active) return;

            active = false;

            try {
              if (qr.isScanning) {
                await qr.stop();
              }

              await qr.clear();
            } catch (error) {
              console.log('Scanner cleanup:', error);
            }

            scanner.current = null;
            setScanning(false);
            setMsg('');

            go(decodedText);
          },
          () => {}
        );

      } catch (error) {
        console.error('QR Scanner Error:', error);

        if (active) {
          setMsg(
            'Unable to start camera: ' +
            (error.message || 'Check camera permission.')
          );
        }
      }
    }

    startScanner();

    return () => {
      active = false;

      if (qr) {
        if (qr.isScanning) {
          qr.stop()
            .then(() => qr.clear())
            .catch(error => console.log(error));
        } else {
          try {
            qr.clear();
          } catch {}
        }
      }

      scanner.current = null;
    };
  }, [scanning]);

  return (
    <>
      <section className="hero">

        <div className="hero-copy">
          <h1>
            See a dirty room? Scan it. Snap it. It's handled.
          </h1>

          <p className="lead">
            Every room has a QR code. Scan it, add a photo,
            and the ticket goes straight to the maintenance
            person who is free right now.
          </p>

          <div className="row">
            <button
              className="btn big"
              onClick={() => {
                setMsg('');
                setScanning(true);
              }}
              disabled={scanning}
            >
              {scanning ? 'Scanner Active' : 'Scan a room QR'}
            </button>

            {!user && (
              <Link className="btn ghost big" to="/login">
                Log in
              </Link>
            )}
          </div>

          <form
            className="manual"
            onSubmit={e => {
              e.preventDefault();
              const c = e.target.room.value;
              if (c) nav('/raise/' + encodeURIComponent(c));
            }}
          >
            <select name="room" required defaultValue="">
              <option value="">or pick a room manually</option>

              {rooms.map(r => (
                <option key={r.id} value={r.code}>
                  {r.code} - {r.name}
                </option>
              ))}
            </select>

            <button className="btn sm">Open</button>
          </form>
        </div>

        <div className="scanner" aria-hidden="true">
          <div className="qrgrid">
            {cells.map(([on, d], i) => (
              <i
                key={i}
                className={on ? 'on' : ''}
                style={{ animationDelay: d + 's' }}
              />
            ))}
          </div>

          <i className="c tl" />
          <i className="c tr" />
          <i className="c bl" />
          <i className="c br" />
          <div className="sweep" />
        </div>

        {scanning && (
          <div className="qr-scanner-section">
            <h3>Scan Room QR Code</h3>

            <div
              id="reader"
              style={{
                width: '100%',
                maxWidth: '450px',
                margin: '15px auto'
              }}
            />

            <button
              className="btn ghost"
              onClick={() => setScanning(false)}
            >
              Close Scanner
            </button>
          </div>
        )}

        {msg && (
          <p style={{ color: 'red', marginTop: '12px' }}>
            {msg}
          </p>
        )}

      </section>

      <section className="flow">
        {[
          ['Scan', 'Point your phone at the QR on the wall.'],
          ['Photo', 'Upload a picture of what needs cleaning.'],
          ['Auto-assign', 'The nearest free cleaner gets it instantly.'],
          ['Fixed', 'Track progress until it is resolved.']
        ].map(([t, p], i) => (
          <div
            className="step rv"
            style={{ '--i': i }}
            key={t}
          >
            <span>{i + 1}</span>
            <h3>{t}</h3>
            <p>{p}</p>
          </div>
        ))}
      </section>

      {stats && (
        <section className="stats">
          <div>
            <Count n={stats.total} />
            <small>tickets raised</small>
          </div>

          <div>
            <Count n={stats.resolved} />
            <small>resolved</small>
          </div>

          <div>
            <Count n={stats.open} />
            <small>being handled</small>
          </div>
        </section>
      )}
    </>
  );
}
