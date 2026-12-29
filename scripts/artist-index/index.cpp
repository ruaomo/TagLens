#include <algorithm>
#include <cmath>
#include <fstream>
#include <iostream>
#include <vector>
#include <cstdint>
using namespace std;
using u=uint32_t;
int main(int argc,char**argv){
 vector<int> ids;vector<double> priority;
 double weight[]={0,.65,.81,1,1.46,2.15};
 int code,count;
 ifstream mapping("mapping");while(mapping>>code)ids.push_back(code);
 ifstream terms("terms");while(terms>>code>>count)
   priority.push_back(weight[code]*min(2.,.65+log(11740666./count)*.19));
 vector<vector<uint16_t>> grouped(atoi(argv[1]));vector<int> totals(grouped.size());
 ifstream offset("offsets.npy",ios::binary),tags("tag_ids.npy",ios::binary);
 offset.seekg(128);tags.seekg(128);
 u prev,lim;offset.read((char*)&prev,4);vector<u> tmp;
 size_t used=0,all=0;
 while(offset.read((char*)&lim,4)){
  u n=lim-prev;prev=lim;tmp.resize(n);tags.read((char*)tmp.data(),4*n);
  int a=-1;bool ok=true;
  for(u v:tmp){
    int k=ids.at(v);if(k==-2){ok=false;break;}
    if(k<=-10){if(a!=-1){ok=false;break;}a=-k-10;}
  }
  all++;
  if(!ok||a<0)continue;
  auto &g=grouped.at(a);auto start=g.size();
  for(u v:tmp)if(ids[v]>=0)g.push_back(ids[v]);
  if(g.size()>start){totals[a]++;used++;}
 }
 ofstream out("sparse",ios::binary);int valid=0;
 vector<int> cnt(priority.size());vector<pair<double,int>> picks;
 for(size_t a=0;a<grouped.size();a++){
  auto &g=grouped[a];int n=totals[a];picks.clear();
  for(int k:g)cnt[k]++;
  for(int k:g)if(cnt[k]){
   double p=min(1.,double(cnt[k])/n);cnt[k]=0;
   auto q=max(1,(int)round(sqrt(p)*15));
   picks.emplace_back(-priority[k]*sqrt(p),((q<<12)|k));
  }
  sort(picks.begin(),picks.end());if(picks.size()>48)picks.resize(48);
  if(picks.size()>=2)valid++;else picks.clear();
  uint16_t num=min(65535,n);unsigned char size=picks.size();out.write((char*)&num,2);out.write((char*)&size,1);
  for(auto p:picks){uint16_t z=p.second;out.write((char*)&z,2);}
 }
 cout<<all<<" "<<used<<" "<<valid<<endl;
}
