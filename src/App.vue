
<template>
  <div id="app">
    <h1>{{ mapName || '加载中...' }}</h1>
  </div>

  <MapWithVehicle ref="mapComponent" />
</template>

<script>
import MapWithVehicle from './components/MapWithVehicle.vue';
import { ref, watchEffect } from 'vue';

export default {
  components: {
    MapWithVehicle
  },
  setup() {
    const mapComponent = ref(null);
    const mapName = ref('');

    watchEffect(() => {
      if (mapComponent.value?.mapName) {
        mapName.value = mapComponent.value.mapName;
      }
    });

    return { mapName, mapComponent };
  }
};
</script>

<style>
#app {
  font-family: Arial, sans-serif;
  text-align: center;
  padding: 20px;
}
</style>
