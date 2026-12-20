import { GET } from './src/app/api/cron/sync-search-console/route';

GET({
  headers: new Headers({ authorization: `Bearer ${process.env.CRON_SECRET}` })
} as any)
  .then(res => res.json())
  .then(data => console.log('Result:', data))
  .catch(err => console.error('Error:', err));
