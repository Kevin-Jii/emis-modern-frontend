import {createApp} from 'vue';
import {VueQueryPlugin, queryClient} from '@emis/shared-store';
import App from './App.vue';
import './styles.css';

createApp(App).use(VueQueryPlugin, {queryClient}).mount('#app');
